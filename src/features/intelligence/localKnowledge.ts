import Dexie, { type Table } from 'dexie';
import { db } from '@/lib/db';

export type LocalKnowledgeSource = 'manual' | 'protocol' | 'workflow' | 'form' | 'import';
export interface LocalKnowledgeDoc {
  id: string; source: LocalKnowledgeSource; title: string; locator: string;
  route?: string; body: string; status: string; updatedAt: string; fileName?: string;
}
export interface LocalKnowledgeHit { doc: LocalKnowledgeDoc; score: number; excerpt: string; summary: string; section?: string }
class ModeKnowledgeDB extends Dexie {
  documents!: Table<LocalKnowledgeDoc, string>;
  constructor() {
    super('mode-local-knowledge-v1');
    this.version(1).stores({ documents: 'id, source, status, updatedAt' });
  }
}
const indexDb = new ModeKnowledgeDB();
const norm = (v: string) => v.toLocaleLowerCase('en').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const STOP_WORDS = new Set(['a','an','and','are','as','at','be','by','can','could','did','do','does','for','from','how','i','in','is','it','may','might','of','on','or','should','the','to','was','were','what','when','where','which','who','why','will','would','with']);

// Map common everyday wording to the terms used in the approved Manual.
// These are search aids only; returned answers still come from source passages.
const QUERY_SYNONYMS: Record<string, string[]> = {
  internet: ['online', 'connection', 'connected'],
  signal: ['online', 'connection', 'connected'],
  wifi: ['online', 'connection', 'connected'],
  change: ['set', 'level change', 'activation'],
  switch: ['set', 'level change', 'activation'],
  level: ['activation', 'operational level'],
  eoc: ['emergency operations center', 'activation'],
  difference: ['definition', 'distinction', 'kind'],
  protocol: ['point of action', 'incident procedure', 'procedure'],
  sop: ['standard operating procedure', 'manual procedure'],
  steps: ['procedure', 'sequence'],
  offline: ['local', 'sync', 'connection'],
};
const tokens = (v: string) => [...new Set(norm(v).split(/\s+/).filter((x) => x.length > 1 && !STOP_WORDS.has(x)))];

export function extractTextFromHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,noscript,svg,nav,footer').forEach((n) => n.remove());
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
export async function readFileText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (file.type === 'text/plain' || ['txt', 'md', 'csv'].includes(ext ?? '')) return file.text();
  if (file.type === 'text/html' || ['html', 'htm'].includes(ext ?? '')) return extractTextFromHtml(await file.text());
  if (file.type === 'application/pdf' || ext === 'pdf') {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
      const page = await pdf.getPage(pageNo);
      const text = await page.getTextContent();
      pages.push('[Page ' + pageNo + '] ' + text.items.map((item) => 'str' in item ? item.str : '').join(' '));
    }
    return pages.join('\n');
  }
  throw new Error('This importer supports PDF, TXT, Markdown, CSV and HTML. Export Office documents to PDF or text before importing.');
}
export async function refreshKnowledgeIndex(): Promise<number> {
  const docs = await db.moo_documents.toArray();
  const updates: LocalKnowledgeDoc[] = [];
  for (const document of docs) {
    // Index only the explicitly approved current version. Never silently promote
    // an older draft/review version or expose superseded Manual text.
    if (document.status !== 'approved' || !document.current_version_id) continue;
    const version = await db.moo_versions.get(document.current_version_id);
    if (!version || version.status !== 'approved' || !version.body_md?.trim()) continue;
    updates.push({
      id: 'manual:' + document.id + ':' + version.id,
      source: 'manual',
      title: document.code + ' — ' + document.title,
      locator: [document.manual, document.chapter_no ? 'Chapter ' + document.chapter_no : null, document.area_no ? 'Area ' + document.area_no : null, document.code, document.title, 'Version ' + version.version, 'Approved'].filter(Boolean).join(' · '),
      route: '/library/doc/' + document.id,
      body: version.body_md,
      status: 'approved',
      updatedAt: version.updated_at ?? version.created_at ?? new Date().toISOString(),
    });
  }
  // Index only approved operational templates and forms. Their registry status is
  // the controlling publication state; drafts and retired items are never evidence.
  const approvedTemplates = await db.protocol_templates.where('status').equals('approved').toArray();
  for (const template of approvedTemplates) {
    const steps = await db.protocol_steps.where('template_id').equals(template.id).sortBy('seq');
    const workflow = template.kind === 'workflow';
    const body = [
      template.purpose ? 'Purpose: ' + template.purpose : '',
      template.trigger_text ? 'Trigger: ' + template.trigger_text : '',
      template.sop_ref ? 'Controlling SOP: ' + template.sop_ref : '',
      template.process_owner ? 'Process owner: ' + template.process_owner : '',
      ...steps.map((step) => 'Step ' + step.seq + ': ' + step.instruction),
    ].filter(Boolean).join('\n');
    if (!body.trim()) continue;
    updates.push({
      id: (workflow ? 'workflow:' : 'protocol:') + template.id,
      source: workflow ? 'workflow' : 'protocol',
      title: template.code + ' — ' + template.title,
      locator: ['MODE ' + (workflow ? 'Workflow' : 'Protocol') + ' Registry', template.code,
        'Approved revision ' + template.template_rev, template.sop_ref ? 'Controlling SOP ' + template.sop_ref : null,
        template.process_owner ? 'Owner ' + template.process_owner : null].filter(Boolean).join(' · '),
      route: (workflow ? '/drrm' : '/drrm/protocols') + '?open=' + encodeURIComponent(template.code),
      body, status: 'approved', updatedAt: template.updated_at ?? template.created_at ?? new Date().toISOString(),
    });
  }
  const approvedForms = await db.form_templates.where('status').equals('approved').toArray();
  for (const form of approvedForms) {
    const fields = form.schema?.fields ?? [];
    const body = [form.purpose ? 'Purpose: ' + form.purpose : '',
      'Fields: ' + fields.map((field) => field.label + (field.required ? ' (required)' : '')).join('; ')].filter(Boolean).join('\\n');
    if (!body.trim()) continue;
    updates.push({ id: 'form:' + form.id, source: 'form', title: form.code + ' — ' + form.title,
      locator: ['MODE Form Registry', form.code, 'Approved revision ' + form.rev].join(' · '),
      route: '/drrm/forms?open=' + encodeURIComponent(form.code), body, status: 'approved',
      updatedAt: form.updated_at ?? form.created_at ?? new Date().toISOString() });
  }

  // Replace every controlled source portion in one transaction. This removes
  // stale or newly unapproved records instead of leaving old evidence searchable.
  await indexDb.transaction('rw', indexDb.documents, async () => {
    for (const source of ['manual', 'protocol', 'workflow', 'form'] as const) {
      await indexDb.documents.where('source').equals(source).delete();
    }
    if (updates.length) await indexDb.documents.bulkPut(updates);
  });
  return updates.length;
}
export function excerptFor(body: string, queryTokens: string[]): string {
  const lower = body.toLocaleLowerCase('en');
  const positions = queryTokens.map((token) => lower.indexOf(token)).filter((index) => index >= 0);
  const at = positions.length ? Math.min(...positions) : 0;
  const start = Math.max(0, at - 170);
  const end = Math.min(body.length, start + 620);
  return (start ? '…' : '') + body.slice(start, end).trim() + (end < body.length ? '…' : '');
}
export function extractiveSummary(body: string, queryTokens: string[], maxSentences = 3): string {
  const sentences = body.replace(/^#{1,6}\s+/gm, '').split(/(?<=[.!?])\s+|\n{2,}/)
    .map((text, index) => ({ text: text.trim(), index }))
    .filter((item) => item.text.length >= 35);
  const ranked = sentences.map((item) => ({
    ...item,
    score: queryTokens.reduce((total, token) => total + (norm(item.text).includes(token) ? 1 : 0), 0),
  })).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, maxSentences);
  return ranked.sort((a, b) => a.index - b.index).map((item) => item.text).join(' ');
}
export function findSectionHeading(body: string, queryTokens: string[]): string | undefined {
  const lower = body.toLocaleLowerCase('en');
  const positions = queryTokens.map((token) => lower.indexOf(token)).filter((index) => index >= 0);
  if (!positions.length) return undefined;
  const firstMatch = Math.min(...positions);
  const headings = [...body.matchAll(/^#{1,6}\s+(.+)$/gm)]
    .filter((heading) => (heading.index ?? Number.POSITIVE_INFINITY) <= firstMatch);
  const lastHeading = headings[headings.length - 1];
  return lastHeading?.[1]?.trim();
}
export function expandQueryTokens(question: string): string[] {
  const base = tokens(question);
  const expanded = new Set(base);
  for (const token of base) for (const synonym of QUERY_SYNONYMS[token] ?? []) {
    for (const part of tokens(synonym)) expanded.add(part);
  }
  return [...expanded];
}

const baseWeight = (term: string, originals: string[]) => originals.includes(term) ? 1 : 0.5;

export function scoreLocalDocument(question: string, doc: Pick<LocalKnowledgeDoc, 'title' | 'locator' | 'body'>): number {
  const queryTokens = tokens(question);
  const searchTokens = expandQueryTokens(question);
  if (!queryTokens.length) return 0;
  const titleText = norm(doc.title + ' ' + doc.locator);
  const bodyText = norm(doc.body);
  const q = norm(question);
  let score = titleText.includes(q) ? 12 : 0;
  for (const term of searchTokens) {
    if (titleText.includes(term)) score += 4;
    if (bodyText.includes(term)) score += baseWeight(term, queryTokens) * 1;
  }
  const coverage = queryTokens.filter((term) => bodyText.includes(term) || (QUERY_SYNONYMS[term] ?? []).some((syn) => bodyText.includes(norm(syn)))).length / queryTokens.length;
  if (coverage < 0.35 || score < 2) return 0;
  return score + Math.round(coverage * 10);
}
export async function searchLocalKnowledge(question: string, limit = 6): Promise<LocalKnowledgeHit[]> {
  const queryTokens = tokens(question);
  const searchTokens = expandQueryTokens(question);
  if (!queryTokens.length) return [];
  const all = await indexDb.documents.toArray();
  const scored: LocalKnowledgeHit[] = [];
  for (const doc of all) {
    if (doc.status !== 'approved' || doc.source === 'import') continue;
    const score = scoreLocalDocument(question, doc);
    if (!score) continue;
    scored.push({ doc, score, excerpt: excerptFor(doc.body, searchTokens), summary: extractiveSummary(doc.body, searchTokens), section: findSectionHeading(doc.body, searchTokens) });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
export async function importLocalDocuments(files: File[]): Promise<number> {
  const docs: LocalKnowledgeDoc[] = [];
  for (const file of files) {
    const body = await readFileText(file);
    if (!body.trim()) continue;
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    docs.push({
      id: 'import:' + hash, source: 'import', title: file.name,
      locator: 'Imported local file · ' + file.name, body,
      status: 'unverified-import', updatedAt: new Date().toISOString(), fileName: file.name,
    });
  }
  await indexDb.documents.bulkPut(docs);
  return docs.length;
}
export async function listImportedDocuments(): Promise<LocalKnowledgeDoc[]> {
  return indexDb.documents.where('source').equals('import').toArray();
}
export async function markImportedDocumentLocallyReviewed(id: string): Promise<void> {
  const doc = await indexDb.documents.get(id);
  if (!doc || doc.source !== 'import') throw new Error('Imported document not found.');
  await indexDb.documents.update(id, { status: 'locally-reviewed-unverified' });
}
export async function getKnowledgeStats() {
  const docs = await indexDb.documents.where('status').equals('approved').toArray();
  const evidenceDocs = docs.filter((doc) => doc.source !== 'import');
  return { count: evidenceDocs.length, characters: evidenceDocs.reduce((sum, d) => sum + d.body.length, 0) };
}
export async function clearImportedDocuments() {
  await indexDb.documents.where('source').equals('import').delete();
}
