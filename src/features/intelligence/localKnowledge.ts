import Dexie, { type Table } from 'dexie';
import { db } from '@/lib/db';

export type LocalKnowledgeSource = 'manual' | 'import';
export interface LocalKnowledgeDoc {
  id: string; source: LocalKnowledgeSource; title: string; locator: string;
  route?: string; body: string; status: string; updatedAt: string; fileName?: string;
}
export interface LocalKnowledgeHit { doc: LocalKnowledgeDoc; score: number; excerpt: string }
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
const tokens = (v: string) => [...new Set(norm(v).split(/\s+/).filter((x) => x.length > 1))];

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
export async function refreshManualIndex(): Promise<number> {
  const docs = await db.moo_documents.toArray();
  const updates: LocalKnowledgeDoc[] = [];
  for (const d of docs) {
    const versions = await db.moo_versions.where('document_id').equals(d.id).toArray();
    const usable = versions.filter((v) => v.status === 'approved' || d.status !== 'approved');
    const version = usable.sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0];
    if (!version?.body_md?.trim()) continue;
    updates.push({
      id: 'manual:' + d.id + ':' + version.id, source: 'manual',
      title: d.code + ' — ' + d.title,
      locator: [d.manual, d.code, d.title, 'Version ' + version.version].join(' · '),
      route: '/library/doc/' + d.id, body: version.body_md, status: version.status,
      updatedAt: version.updated_at ?? version.created_at ?? new Date().toISOString(),
    });
  }
  await indexDb.documents.bulkPut(updates);
  return updates.length;
}
function excerptFor(body: string, queryTokens: string[]): string {
  const lower = norm(body);
  let at = -1;
  for (const token of queryTokens) { at = lower.indexOf(token); if (at >= 0) break; }
  const start = Math.max(0, (at < 0 ? 0 : at) - 170);
  return (start ? '…' : '') + body.slice(start, Math.min(body.length, start + 620)).trim() +
    (start + 620 < body.length ? '…' : '');
}
export async function searchLocalKnowledge(question: string, limit = 6): Promise<LocalKnowledgeHit[]> {
  const queryTokens = tokens(question);
  if (!queryTokens.length) return [];
  const all = await indexDb.documents.toArray();
  const q = norm(question);
  const scored: LocalKnowledgeHit[] = [];
  for (const doc of all) {
    const titleText = norm(doc.title + ' ' + doc.locator);
    const bodyText = norm(doc.body);
    let score = titleText.includes(q) ? 12 : 0;
    for (const term of queryTokens) {
      if (titleText.includes(term)) score += 4;
      if (bodyText.includes(term)) score += 1;
    }
    const coverage = queryTokens.filter((term) => bodyText.includes(term)).length / queryTokens.length;
    if (coverage < 0.45 || score < 3) continue;
    score += Math.round(coverage * 10);
    scored.push({ doc, score, excerpt: excerptFor(doc.body, queryTokens) });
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
      status: 'locally-imported', updatedAt: new Date().toISOString(), fileName: file.name,
    });
  }
  await indexDb.documents.bulkPut(docs);
  return docs.length;
}
export async function getKnowledgeStats() {
  const docs = await indexDb.documents.toArray();
  return { count: docs.length, characters: docs.reduce((sum, d) => sum + d.body.length, 0) };
}
export async function clearImportedDocuments() {
  await indexDb.documents.where('source').equals('import').delete();
}
