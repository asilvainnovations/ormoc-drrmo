import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookOpen, Bot, CheckCircle2, CircleHelp, ClipboardCheck,
  Database, FileText, ListChecks, MessageCircle, RadioTower, Search, Send, Settings, ShieldCheck, Sparkles,
  Trash2, X, type LucideIcon,
} from 'lucide-react';
import { db } from '@/lib/db';
import { canUseVault } from '@/features/vault/access';
import { useAuth } from '@/lib/auth';
import { templateIsWorkflow } from '@/features/protocols/labels';
import { tip } from '@/components/Tooltip';
import { refreshKnowledgeIndex, searchLocalKnowledge, importLocalDocuments, getKnowledgeStats, clearImportedDocuments, listImportedDocuments, markImportedDocumentLocallyReviewed, type LocalKnowledgeHit, type LocalKnowledgeDoc } from '@/features/intelligence/localKnowledge';

type Guidance = {
  id: string;
  title: string;
  terms: string[];
  answer: string;
  route?: string;
  routeLabel?: string;
};

type SearchHit = { title: string; detail: string; to: string; kind: 'manual' | 'workflow' | 'protocol' | 'form' | 'validation' };
type Message = { id: string; role: 'user' | 'assistant'; text: string; links?: SearchHit[]; source?: string; evidence?: LocalKnowledgeHit[]; noMatch?: boolean; nextAction?: { label: string; route: string } };

const GUIDANCE: Guidance[] = [
  {
    id: 'overview',
    title: 'What MODE does',
    terms: ['what is mode', 'what does mode do', 'purpose of mode', 'platform overview', 'about mode'],
    answer: 'MODE is the digital operations and institutional knowledge platform supporting the Ormoc City CDRRMO and EOC Manuals. It brings together institutional assessment, the Manual Library, DRRM workflows and protocols, EOC records, risk information and learning. The approved Manuals and valid City issuances remain authoritative; MODE does not replace them.',
    route: '/',
    routeLabel: 'Public overview',
  },
  {
    id: 'today',
    title: 'Today and the dashboard',
    terms: ['today', 'dashboard', 'what needs attention', 'quick actions', 'my day'],
    answer: 'Today is the role-aware starting page. It brings together the information and actions relevant to your assigned work, such as current notices, assessment priorities, review follow-ups, operational summaries and quick links. Cards depend on your role and the records available on this device. Check each card’s source and freshness before acting.',
    route: '/today',
    routeLabel: 'Open Today',
  },
  {
    id: 'validation',
    title: 'Validation workspace',
    terms: ['validation', 'review register', 'outstanding decisions', 'workshop', 'review comments', 'manual review'],
    answer: 'Validation brings together the Manual review register, outstanding decisions, stakeholders and workshop follow-through. A review comment or validation input is not formal approval. Draft Manual text remains a draft until the authorised City process is completed and the CDRRMO Head approves the relevant version.',
    route: '/governance',
    routeLabel: 'Open Validation',
  },
  {
    id: 'eoc',
    title: 'EOC operations and authority',
    terms: ['eoc', 'alert level', 'white blue red', 'activate eoc', 'change level', 'eoc activation'],
    answer: 'No. You cannot change the EOC level while offline. MODE saves some entries on your device for later synchronisation, but an EOC level change is an authority action and must be made while connected. Only the EOC Manager or CDRRMO Head can make the change. Once connected, the authorised officer should record the reason and relevant authority in the EOC level-change process.',
    route: '/eoc',
    routeLabel: 'Open EOC',
  },
  {
    id: 'offline',
    title: 'Offline work and synchronisation',
    terms: ['offline', 'without internet', 'no internet', 'no signal', 'sync', 'synchronise', 'synchronization', 'waiting to send'],
    answer: 'MODE reads from the copy already stored on this device. Offline-capable entries are saved locally and placed in the sync queue; they are sent when a connection returns. Check the status band and Settings → Sync to see what is waiting, refused or in conflict. Keep the device available until important entries show as synced. Actions that carry authority—such as EOC level changes, approvals, declaration steps and role grants—need a live connection and are not queued for later.',
    route: '/settings/sync',
    routeLabel: 'Check sync status',
  },
  {
    id: 'manual',
    title: 'The Manual Library',
    terms: ['library', 'manual', 'chapter', 'annex', 'approved manual', 'sop text'],
    answer: 'The Library is the structured digital companion to the integrated CDRRMO and EOC Manual. Use the Parts, functional areas, chapters and search to locate controlled text and related annexes. Check the version and status shown. The approved Manual remains the legal and institutional reference; a new platform entry or draft does not automatically change it.',
    route: '/library',
    routeLabel: 'Open Library',
  },
  {
    id: 'sop-vs-template',
    title: 'SOP, protocol, workflow and form',
    terms: ['sop', 'protocol', 'workflow', 'form', 'difference between sop and protocol', 'what is a workflow'],
    answer: 'In practical EOC work, an SOP (Standard Operating Procedure) describes the agreed steps personnel follow to carry out a task consistently. A protocol sets out the rules, conditions, standards or coordination requirements that guide how a decision or action should be handled. In MODE, a protocol may be turned into a practical checklist for use during an incident or duty shift. A workflow is different: it coordinates a process across offices, often over several days or weeks. The Manual sections found here refer to SOPs and protocols, but the excerpts do not formally define the difference. So treat this as a practical explanation of how the terms are used, not a formal definition from the Manual. Check the status of each item before using it; a draft is not an approved City procedure.',
    route: '/drrm',
    routeLabel: 'Open DRRM',
  },
  {
    id: 'drrm',
    title: 'DRRM workflows and protocols',
    terms: ['drrm', 'run protocol', 'run a workflow', 'checklist', 'procedure', 'forms'],
    answer: 'DRRM groups workflows, protocols and forms by the four DRRM thematic areas. Open a template, check its status and controlling SOP, then follow its steps. A drill is not the same as a live run. A draft template must not be presented as an approved City procedure.',
    route: '/drrm',
    routeLabel: 'Open DRRM',
  },
  {
    id: 'assessment',
    title: 'Institutional assessment',
    terms: ['assessment', 'iat', 'indicator', 'score', 'evidence', 'maturity', 'action plan'],
    answer: 'The Institutional Assessment Tool records indicator responses and evidence for a defined assessment cycle. Read scores together with the indicator criteria, evidence strength, review/validation state and applicable denominator. An uploaded file is not automatically validated, and a score is not by itself proof of legal compliance or operational readiness.',
    route: '/assess',
    routeLabel: 'Open Assessment',
  },
  {
    id: 'risk',
    title: 'Risk information and warnings',
    terms: ['risk', 'hazard', 'warning', 'advisory', 'forecast', 'pagasa', 'phivolcs', 'mgb', 'ddrive'],
    answer: 'MODE’s risk screens and maps are decision-support materials. They are not forecasts and MODE is not an official warning service. Check the issuing agency, date, geographic coverage, uncertainty and validation status. Follow official advisories from PAGASA, PHIVOLCS, MGB and other competent agencies. Do not create local technical thresholds unless they are supported by official products and approved City plans.',
    route: '/eoc/risk',
    routeLabel: 'Open Risk',
  },
  {
    id: 'authority',
    title: 'Declarations and protective action',
    terms: ['declaration', 'state of calamity', 'imminent disaster', 'evacuation order', 'who can declare', 'ra 12287', 'does eoc activation declare'],
    answer: 'MODE can help authorised staff document and coordinate a process; it does not confer legal authority. EOC activation, a State of Calamity declaration and a State of Imminent Disaster declaration are distinct. Evacuation and other protective actions must follow the authority assigned by law and valid City issuances. Check the controlling SOP and seek guidance from the designated decision-maker.',
    route: '/eoc/aa',
    routeLabel: 'Open Anticipatory Action',
  },
  {
    id: 'roles',
    title: 'Accounts, access and roles',
    terms: ['role', 'permission', 'access', 'account', 'sign up', 'cannot see', 'administrator'],
    answer: 'A new account has no City data access until an administrator approves the account and grants a role. MODE has ten roles: CDRRMO Head, EOC Manager, EOC staff, duty officer, assessor, validator, lead-office focal, author, viewer and administrator. Database access rules enforce permissions; a screen or menu being visible does not grant authority. Contact the CDRRMO administrator if your access appears incorrect.',
    route: '/settings',
    routeLabel: 'Open Settings',
  },
  {
    id: 'privacy',
    title: 'Privacy and safe records',
    terms: ['privacy', 'personal information', 'evacuee names', 'patient names', 'informant', 'data protection'],
    answer: 'Do not enter names of evacuees, patients or informants. MODE is designed to use aggregate barangay counts for affected people; blank counts mean not reported, not zero. Use the City’s approved records-management and privacy instructions. Never send passwords, one-time codes or unnecessary personal information through ordinary email.',
    route: '/policies/privacy',
    routeLabel: 'Read the Privacy Policy',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    terms: ['notification', 'bell', 'notices', 'reminder', 'urgent message', 'overdue'],
    answer: 'The bell and Settings → Notifications show notices derived from records already available on this device, including selected EOC, sync, request, protocol and overdue-action changes. Read marks and choices stay on this device. These are in-app prompts, not public warnings or push messages; they do not reach a closed app and are not proof that an action was completed.',
    route: '/settings/notifications',
    routeLabel: 'Manage notifications',
  },
  {
    id: 'language',
    title: 'Language settings',
    terms: ['language', 'filipino', 'tagalog', 'bisaya', 'ormocanon', 'translate'],
    answer: 'Choose English, Filipino (Tagalog) or Ormocanon (Bisaya) in Settings or the accessibility toolbar. The current language setting changes the workspace navigation and selected dashboard text. The Manual, legal citations and tooltips remain in English so official wording and references stay exact.',
    route: '/settings',
    routeLabel: 'Open Settings',
  },
  {
    id: 'appearance',
    title: 'Appearance and accessibility',
    terms: ['theme', 'dark mode', 'light mode', 'large text', 'contrast', 'reduced motion', 'accessibility toolbar'],
    answer: 'Open Appearance to choose Light, Dark or the device setting. The accessibility toolbar can enlarge text, increase contrast, use a plainer font and reduce motion. Use a keyboard or assistive technology and report any barrier through MODE Support. No independent formal accessibility audit has yet been completed.',
    route: '/settings',
    routeLabel: 'Open Settings',
  },
  {
    id: 'search',
    title: 'Search and local help',
    terms: ['search', 'ctrl k', 'command k', 'find sop', 'find form', 'find chapter'],
    answer: 'Open Search from the status band or press Ctrl+K (⌘K on a Mac). Search can find workspace screens, Manual sections by code/title/alias, DRRM workflows and protocols, and forms. MODE Intelligence adds plain-language guidance and looks through the local Manual/procedure/form catalogue on this device.',
    route: '/today',
    routeLabel: 'Return to Today',
  },
  {
    id: 'settings',
    title: 'Settings',
    terms: ['settings', 'sync settings', 'preferences', 'sign out', 'users and roles'],
    answer: 'Settings contains your account and assigned roles, device appearance and language, sync/offline data, notification choices, and—depending on your role—user/role management and other administration pages. Review sync status before signing out or clearing browser data.',
    route: '/settings',
    routeLabel: 'Open Settings',
  },
];

// Retained as a small deterministic matching helper for existing tests and
// catalogue-level navigation. It is deliberately not used to answer policy
// questions: those require a passage from the approved local document index.
const normalise = (value: string) => value.toLocaleLowerCase('en').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function matchGuidance(question: string): Guidance | null {
  const q = normalise(question);
  if (!q) return null;
  const offlineIntent = ['offline', 'without internet', 'no internet', 'no signal'].some((term) => q.includes(term));
  if (offlineIntent) return GUIDANCE.find((item) => item.id === 'offline') ?? null;
  const words = q.split(/\s+/).filter((word) => word.length > 2);
  const ranked = GUIDANCE.map((item) => {
    const terms = item.terms.map(normalise);
    const score = terms.reduce((total, term) => total + (q.includes(term) ? Math.max(4, term.split(' ').length * 3) : 0), 0)
      + words.filter((word) => terms.some((term) => term.includes(word))).length;
    return { item, score };
  }).sort((a, b) => b.score - a.score);
  const best = ranked[0];
  return best && best.score >= 4 ? best.item : null;
}

async function findLocalReferences(question: string): Promise<SearchHit[]> {
  const [documents, templates, forms, reviewItems, decisions] = await Promise.all([
    db.moo_documents.toArray(), db.protocol_templates.toArray(), db.form_templates.toArray(),
    db.manual_review_items.toArray(), db.outstanding_decisions.toArray(),
  ]);
  const hits: Array<SearchHit & { score: number }> = [];
  const scoreText = (text: string) => {
    const q = normalise(question), hay = normalise(text);
    if (!q || !hay) return 0;
    return (hay.includes(q) ? 10 : 0) + q.split(/\s+/).filter((w) => w.length > 1 && hay.includes(w)).length * 2;
  };
  for (const d of documents) {
    const score = scoreText([d.code, d.title, d.manual, ...(d.aliases ?? [])].join(' '));
    if (score >= 2) hits.push({ score, kind: 'manual', title: d.code + ' — ' + d.title,
      detail: 'Manual catalogue · ' + d.manual + ' · ' + d.status, to: '/library/doc/' + d.id });
  }
  for (const t of templates.filter((item) => item.status !== 'retired')) {
    const score = scoreText([t.code, t.title, t.sop_ref ?? '', t.process_owner ?? '', t.purpose ?? '', t.trigger_text ?? ''].join(' '));
    if (score >= 2) {
      const workflow = templateIsWorkflow(t);
      hits.push({ score, kind: workflow ? 'workflow' : 'protocol', title: t.code + ' — ' + t.title,
        detail: (workflow ? 'Workflow' : 'Protocol') + ' · ' + t.status + ' · ' + (t.sop_ref ?? 'Controlling SOP not listed'),
        to: (workflow ? '/drrm' : '/drrm/protocols') + '?open=' + encodeURIComponent(t.code) });
    }
  }
  for (const form of forms.filter((item) => item.status !== 'retired')) {
    const score = scoreText([form.code, form.title, form.purpose ?? ''].join(' '));
    if (score >= 2) hits.push({ score, kind: 'form', title: form.code + ' — ' + form.title,
      detail: 'DRRM form catalogue · ' + form.status, to: '/drrm/forms?open=' + encodeURIComponent(form.code) });
  }
  for (const item of reviewItems) {
    const score = scoreText([item.source_tracker_id, item.title, item.description ?? '', item.chapter_ref ?? '',
      item.section_ref ?? '', item.task ?? '', item.required_action ?? '', item.lead_office ?? ''].join(' '));
    if (score >= 2) hits.push({ score, kind: 'validation', title: item.source_tracker_id + ' — ' + item.title,
      detail: 'Validation register · ' + item.validation_status.replace(/_/g, ' ') + ' · ' + item.review_status.replace(/_/g, ' ')
        + ' · Lead: ' + (item.lead_office ?? 'not assigned')
        + (item.printed_pages ? ' · Locator: ' + item.printed_pages : ' · Manual page/paragraph locator pending'),
      to: '/governance' });
  }
  for (const item of decisions) {
    const score = scoreText([item.source_decision_id, item.question, item.domain ?? '', item.manual_coverage ?? '',
      item.accountable_owner_office, item.supporting_validators ?? ''].join(' '));
    if (score >= 2) hits.push({ score, kind: 'validation', title: item.source_decision_id + ' — ' + item.question,
      detail: 'Outstanding decision · ' + item.decision_status.replace(/_/g, ' ') + ' · Owner: ' + item.accountable_owner_office
        + ' · Evidence required: ' + (item.evidence_required ?? 'not specified'),
      to: '/governance' });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 5).map(({ score: _score, ...hit }) => hit);
}

async function makeAnswer(question: string): Promise<Message> {
  // Rebuild the local index from the current device copy before every answer so
  // stale or newly unapproved source records cannot remain in the evidence set.
  await refreshKnowledgeIndex();
  const [evidence, links] = await Promise.all([
    searchLocalKnowledge(question, 5),
    findLocalReferences(question),
  ]);
  const guidance = matchGuidance(question);
  const bestEvidence = evidence[0];
  const validationLink = links.find((item) => item.kind === 'validation');
  const nextAction = guidance?.route
    ? { label: guidance.routeLabel ?? 'Open the relevant workspace', route: guidance.route }
    : validationLink
      ? { label: 'Open Validation', route: validationLink.to }
      : bestEvidence?.doc.route
        ? { label: 'Open the approved source', route: bestEvidence.doc.route }
        : links[0]
          ? { label: 'Open the related MODE record', route: links[0].to }
          : { label: 'Open the Manual Library', route: '/library' };

  if (guidance) {
    const limitation = evidence.length ? '' :
      '\n\nLimit: I did not find a matching approved source passage on this device. Treat this as MODE workspace guidance, not a formal City policy or legal interpretation. Check the controlling Manual, current City issuance or responsible office before taking an authority action.';
    return {
      id: 'a-' + Date.now(), role: 'assistant', text: guidance.answer + limitation,
      evidence, links: evidence.length ? undefined : links,
      source: evidence.length
        ? 'Evidence: approved source records indexed on this device. See the references below.'
        : 'Basis: built-in MODE workspace guidance. No supporting approved passage was retrieved.',
      nextAction,
    };
  }

  if (bestEvidence) {
    const sourceLabel = bestEvidence.doc.source === 'manual' ? 'approved Manual section'
      : bestEvidence.doc.source === 'protocol' ? 'approved protocol'
        : bestEvidence.doc.source === 'workflow' ? 'approved workflow' : 'approved form';
    const sourceSummary = bestEvidence.summary || bestEvidence.excerpt;
    return {
      id: 'a-' + Date.now(), role: 'assistant',
      text: 'I found an approved ' + sourceLabel + ': ' + bestEvidence.doc.title + '.\n\nWhat the source says: ' + sourceSummary
        + '\n\nLimit: this is a source-based summary, not a new City rule. The retrieved passage may not settle every part of your question; check the full source and its controlling authority before acting.',
      evidence, links: links.filter((item) => item.kind === 'validation'), source: 'Evidence: ' + sourceLabel + ' indexed from the approved local MODE copy.',
      nextAction,
    };
  }

  if (links.length) return {
    id: 'a-' + Date.now(), role: 'assistant',
    text: links.some((item) => item.kind === 'validation')
      ? 'I could not find an approved Manual or procedure passage that settles this question. I found related validation-tracker records instead. They show what is still under review, who leads the item and what evidence or decision is expected; they are not approved policy. Open Validation to check the current record and follow up with the named lead office.'
      : 'I could not find an approved passage that answers this question. I found related catalogue records, but their titles do not establish what the documents require. Open the record and check its approval status, controlling SOP and full content; if authority or interpretation is unclear, refer it to the responsible office.',
    links, source: 'Limit: catalogue metadata is a locator, not evidence of a rule.', noMatch: true, nextAction,
  };

  return {
    id: 'a-' + Date.now(), role: 'assistant',
    text: 'I cannot give a reliable answer from the approved sources currently stored on this device. I do not want to guess about a City procedure. Check the Manual Library or refer the question to the responsible office. If the answer depends on a current issuance, confirm the latest controlled copy first.',
    source: 'Limit: no supporting approved source was available in the local index.', noMatch: true, nextAction,
  };
}

type TourStep = { title: string; path: string; icon: LucideIcon; purpose: string; action: string };

// Always-present first step. Used as the fallback so indexed access is never undefined
// (the project compiles with noUncheckedIndexedAccess).
const TODAY_STEP: TourStep = {
  title: 'Today',
  path: '/today',
  icon: Sparkles,
  purpose: 'Your role-aware starting point. Review the information, notices and quick actions relevant to the work assigned to your account.',
  action: 'Check the source, reporting period and freshness on each card before acting.',
};

const TOUR_STEPS: TourStep[] = [
  TODAY_STEP,
  { title: 'Validation', path: '/governance', icon: ClipboardCheck, purpose: 'The review register, outstanding decisions, stakeholder work and workshop follow-through help offices examine the Manual and close documented review items.', action: 'Open a review item and check its evidence, owner, status and next action. Review is not formal approval.' },
  { title: 'EOC', path: '/eoc', icon: RadioTower, purpose: 'The Emergency Operations Center workspace brings together its operational level, logbook, SitReps, requests, resources, coordination and anticipatory-action records.', action: 'Use the approved EOC arrangements. Authority actions require a live connection.' },
  { title: 'DRRM', path: '/drrm', icon: ListChecks, purpose: 'Find workflows, protocols and forms grouped by DRRM thematic area. A protocol supports an event or duty shift; a workflow coordinates a longer multi-office process.', action: 'Check the template status and its controlling SOP before starting a live run or drill.' },
  { title: 'Library', path: '/library', icon: BookOpen, purpose: 'Read the integrated Manual, navigate chapters and annexes, and follow links to SOPs, forms and assessment indicators.', action: 'Check the version and approval status. The approved Manual remains authoritative.' },
  { title: 'Vault', path: '/vault', icon: FileText, purpose: 'The Document Vault holds controlled source documents and supporting material for authorised users, with access governed by your role.', action: 'Use the document’s source, issue date and review status. Do not distribute restricted files outside approved channels.' },
  { title: 'Assess', path: '/assess', icon: ClipboardCheck, purpose: 'The Institutional Assessment Tool records indicator responses, evidence, maturity and improvement actions for a defined assessment cycle.', action: 'A submitted file is not automatically validated; check evidence and review status.' },
  { title: 'Tools', path: '/tools', icon: Search, purpose: 'Open the ICS simulator, continuity-planning and readiness tools, evacuation/camp tools and linked hazard-information services.', action: 'Treat simulators as exercises and linked agency services as the authoritative source for their products.' },
  { title: 'Settings', path: '/settings', icon: Settings, purpose: 'Review your account and assigned roles, this device’s language and appearance, sync/offline data, notifications and the administration options available to your role.', action: 'Before signing out or clearing data, check the sync page for entries still waiting on this device.' },
  { title: 'Notifications', path: '/settings/notifications', icon: CircleHelp, purpose: 'Review in-app notices and choose which kinds appear on this device. Notices are prompts derived from local records, not public warnings or push messages.', action: 'Open the linked record and complete the work in its source workflow; marking a notice as read does not complete the action.' },
];

const QUICK_QUESTIONS = [
  'Can I change the EOC level while offline?',
  'What is the difference between an SOP and a protocol?',
  'Where can I find a form or Manual section?',
];


function LocalSourcesPanel() {
  const [stats, setStats] = useState({ count: 0, characters: 0 });
  const [imports, setImports] = useState<LocalKnowledgeDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refreshStats = async () => {
    const [nextStats, nextImports] = await Promise.all([getKnowledgeStats(), listImportedDocuments()]);
    setStats(nextStats);
    setImports(nextImports.sort((a, b) => a.title.localeCompare(b.title)));
  };
  useEffect(() => { void refreshStats().catch(() => setError('Could not read this browser’s local index.')); }, []);
  const refresh = async () => {
    setBusy(true); setError('');
    try { await refreshKnowledgeIndex(); await refreshStats(); }
    catch { setError('Source index refresh failed. Check that the local Manual database has finished loading.'); }
    finally { setBusy(false); }
  };
  const importFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    setBusy(true); setError('');
    try { await importLocalDocuments(files); await refreshStats(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Local file import failed.'); }
    finally { setBusy(false); event.target.value = ''; }
  };
  const approveImport = async (id: string) => {
    setBusy(true); setError('');
    try { await markImportedDocumentLocallyReviewed(id); await refreshStats(); }
    catch { setError('Could not update this document’s local approval status.'); }
    finally { setBusy(false); }
  };
  const clearImports = async () => {
    setBusy(true); setError('');
    try { await clearImportedDocuments(); await refreshStats(); }
    catch { setError('Could not remove imported documents from this browser.'); }
    finally { setBusy(false); }
  };
  return <div className="min-h-0 flex-1 overflow-y-auto p-4">
    <div className="rounded-sheet border border-line bg-paper p-4">
      <div className="flex items-center justify-between"><h3 className="font-display font-bold">Browser knowledge index</h3><ShieldCheck className="h-5 w-5 text-action" /></div>
      <p className="mt-2 text-sm text-muted">Searchable approved documents: <strong>{stats.count}</strong><br />Indexed characters: <strong>{stats.characters.toLocaleString()}</strong></p>
      <button type="button" onClick={refresh} disabled={busy} className="mt-3 min-h-10 rounded-control bg-action px-3 text-sm font-semibold text-on-action disabled:opacity-40">Refresh approved source index</button>
      <label className="mt-4 block text-sm font-semibold">Import a local document
        <input className="mt-2 block w-full text-sm" type="file" multiple accept=".pdf,.txt,.md,.csv,.html,.htm,text/plain,text/html,application/pdf" onChange={importFiles} />
      </label>
      <p className="mt-2 text-xs leading-5 text-muted">Imported files are never treated as approved answer evidence. A local check can help you keep track of a copy, but only the controlled approval record establishes its authority.</p>
      {error && <p role="alert" className="mt-3 rounded-control bg-red-50 p-2 text-sm text-red-800">{error}</p>}
      {imports.length > 0 && <div className="mt-4 space-y-2"><h4 className="text-sm font-bold">Imported files</h4>{imports.map((doc) => <div key={doc.id} className="rounded-control border border-line bg-surface p-3"><p className="break-words text-sm font-semibold">{doc.title}</p><p className="mt-1 text-xs text-muted">{doc.status === 'locally-reviewed-unverified' ? 'Locally checked · not approved evidence' : 'Unverified import · not used as answer evidence'}</p>{doc.status !== 'locally-reviewed-unverified' && <button type="button" disabled={busy} onClick={() => approveImport(doc.id)} className="mt-2 min-h-9 rounded-control border border-line px-3 text-xs font-semibold hover:bg-sky-soft disabled:opacity-40">I have checked this copy against the controlled source</button>}</div>)}</div>}
      <button type="button" onClick={clearImports} disabled={busy || imports.length === 0} className="mt-4 inline-flex min-h-9 items-center gap-2 text-sm text-bad disabled:opacity-40"><Trash2 className="h-4 w-4" />Remove all imported files from index</button>
    </div>
    <p className="mt-4 text-xs leading-5 text-muted">Imported files and extracted text remain in this browser’s IndexedDB and are not uploaded or synchronised. PDF text extraction is local. Scanned/image-only PDFs need a searchable copy; no OCR is used.</p>
  </div>;
}

export function ModeIntelligence() {
  const navigate = useNavigate();
  const { has } = useAuth();
  const steps = useMemo(() => TOUR_STEPS.filter((step) => step.title !== 'Vault' || canUseVault(has)), [has]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'ask' | 'tour' | 'sources'>('ask');
  const [tourIndex, setTourIndex] = useState(0);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{
    id: 'welcome', role: 'assistant',
    text: 'Hi. Ask your question in your own words. I can help you find guidance in the approved Manual and explain how MODE works. I will show the source when I have one. I cannot approve actions, change operational levels or issue official warnings.',
    source: 'No paid AI or external language model is used.',
  }]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useEffect(() => {
    if (open && view === 'ask') inputRef.current?.focus();
  }, [open, view]);

  const startTour = () => {
    setView('tour');
    setTourIndex(0);
    setOpen(true);
    navigate((steps[0] ?? TODAY_STEP).path);
  };
  const moveTour = (next: number) => {
    const bounded = Math.max(0, Math.min(steps.length - 1, next));
    setTourIndex(bounded);
    const target = steps[bounded];
    if (target) navigate(target.path);
  };
  const finishTour = () => {
    try { localStorage.setItem('mode.workspace-tour.completed', '1'); } catch { /* device storage may be unavailable */ }
    setView('ask');
    setOpen(false);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;
    setDraft('');
    setMessages((items) => [...items, { id: 'q-' + Date.now(), role: 'user', text: question }]);
    setBusy(true);
    try {
      const answer = await makeAnswer(question);
      setMessages((items) => [...items, answer]);
    } catch {
      setMessages((items) => [...items, {
        id: 'a-' + Date.now(), role: 'assistant',
        text: 'The local catalogue could not be opened just now. Check that MODE has finished loading its device data, then try again. You can still use Search (Ctrl+K / ⌘K).',
        source: 'Local-only assistant; no external service was contacted.',
      }]);
    } finally {
      setBusy(false);
    }
  };

  const activeStep: TourStep = steps[tourIndex] ?? steps[0] ?? TODAY_STEP;
  const StepIcon = activeStep.icon;

  return (
    <>
      <button type="button" onClick={() => { setOpen((value) => !value); setView('ask'); }}
        aria-expanded={open} aria-controls="mode-intelligence-panel"
        {...tip('Open MODE Intelligence for plain-language help and a guided workspace tour')}
        className="fixed bottom-[calc(5.1rem+env(safe-area-inset-bottom))] right-3 z-[70] inline-flex min-h-tap items-center gap-2 rounded-full border border-action/30 bg-action px-4 text-sm font-bold text-on-action shadow-raised hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:right-5">
        <Bot className="h-5 w-5" aria-hidden />
        <span>MODE Intelligence</span>
      </button>

      {open && (
        <section id="mode-intelligence-panel" role="dialog" aria-modal="false" aria-labelledby="mode-intelligence-title"
          className="fixed bottom-[calc(8.8rem+env(safe-area-inset-bottom))] right-3 z-[70] flex max-h-[min(72vh,42rem)] w-[min(92vw,27rem)] flex-col overflow-hidden rounded-sheet border border-line bg-surface shadow-sheet sm:bottom-24 sm:right-5">
          <header className="flex items-center justify-between gap-3 border-b border-line bg-sky-soft/60 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-on-action"><Bot className="h-5 w-5" aria-hidden /></span>
              <div className="min-w-0">
                <h2 id="mode-intelligence-title" className="truncate font-display font-bold">MODE Intelligence</h2>
                <p className="text-xs text-muted">Local guidance · Works with the device copy</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close MODE Intelligence"
              {...tip('Close the help panel')} className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-control hover:bg-surface"><X className="h-5 w-5" aria-hidden /></button>
          </header>

          <div className="flex gap-1 border-b border-line px-3 py-2">
            <button type="button" onClick={() => setView('sources')} className="min-h-10 flex-1 rounded-control px-3 text-sm font-semibold text-muted hover:bg-sky-soft/60"><Database className="mr-1 inline h-4 w-4" />Sources</button>
            <button type="button" onClick={() => setView('ask')} aria-pressed={view === 'ask'}
              className={'min-h-10 flex-1 rounded-control px-3 text-sm font-semibold ' + (view === 'ask' ? 'bg-action text-on-action' : 'text-muted hover:bg-sky-soft/60')}>
              <MessageCircle className="mr-1.5 inline h-4 w-4" aria-hidden />Ask MODE
            </button>
            <button type="button" onClick={startTour} aria-pressed={view === 'tour'}
              className={'min-h-10 flex-1 rounded-control px-3 text-sm font-semibold ' + (view === 'tour' ? 'bg-action text-on-action' : 'text-muted hover:bg-sky-soft/60')}>
              <BookOpen className="mr-1.5 inline h-4 w-4" aria-hidden />Workspace tour
            </button>
          </div>

          {view === 'sources' ? <LocalSourcesPanel /> : view === 'tour' ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-data text-xs font-bold uppercase tracking-wider text-action">Step {tourIndex + 1} of {steps.length}</p>
                <button type="button" onClick={() => setView('ask')} className="min-h-10 rounded-control px-2 text-xs font-semibold text-muted underline">Back to questions</button>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-soft text-action"><StepIcon className="h-5 w-5" aria-hidden /></span>
                <h3 className="font-display text-xl font-bold">{activeStep.title}</h3>
              </div>
              <p className="mt-4 leading-6">{activeStep.purpose}</p>
              <div className="mt-4 rounded-control border border-line bg-paper p-3">
                <p className="font-semibold">What to do here</p>
                <p className="mt-1 text-sm leading-6 text-muted">{activeStep.action}</p>
                <Link to={activeStep.path} onClick={() => setOpen(false)} className="mt-3 inline-flex min-h-tap items-center gap-2 font-semibold text-action underline">
                  Open {activeStep.title} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <div className="mt-5 flex items-center justify-between gap-2">
                <button type="button" onClick={() => moveTour(tourIndex - 1)} disabled={tourIndex === 0}
                  className="inline-flex min-h-tap items-center gap-1 rounded-control border border-line px-3 text-sm font-semibold disabled:opacity-40">
                  <ArrowLeft className="h-4 w-4" aria-hidden />Back
                </button>
                {tourIndex === steps.length - 1 ? (
                  <button type="button" onClick={finishTour} className="inline-flex min-h-tap items-center gap-1 rounded-control bg-action px-4 text-sm font-bold text-on-action">
                    Finish <CheckCircle2 className="h-4 w-4" aria-hidden />
                  </button>
                ) : (
                  <button type="button" onClick={() => moveTour(tourIndex + 1)} className="inline-flex min-h-tap items-center gap-1 rounded-control bg-action px-4 text-sm font-bold text-on-action">
                    Next <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </div>
              <button type="button" onClick={finishTour} className="mt-3 min-h-10 text-xs font-semibold text-muted underline">End tour</button>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" role="log" aria-live="polite" aria-relevant="additions">
                {messages.map((message) => (
                  <div key={message.id} className={message.role === 'user' ? 'ml-8 rounded-sheet bg-action p-3 text-on-action' : 'mr-3 rounded-sheet border border-line bg-paper p-3'}>
                    <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
                    {message.noMatch && <p className="mt-2 inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900">Source not found</p>}
                    {message.evidence && message.evidence.length > 0 && <div className="mt-4 border-t border-line/70 pt-3"><p className="text-sm font-semibold">Approved source references</p><p className="mt-1 text-xs text-muted">The source status and locator are shown below. Open the record to check the full controlled text.</p>{message.evidence.map((hit) => <div key={hit.doc.id} className="mt-2 rounded-control border border-line bg-surface p-3"><p className="text-sm font-bold">{hit.doc.title}</p><p className="text-xs text-muted">{hit.doc.locator} · {hit.doc.status}</p>{hit.section && <p className="mt-1 text-xs font-semibold text-muted">Section: {hit.section}</p>}<p className="mt-2 text-xs font-semibold text-muted">Relevant passage</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{hit.summary || hit.excerpt}</p><details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-action">Read more from this section</summary><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{hit.excerpt}</p></details>{hit.doc.route && <Link to={hit.doc.route} onClick={() => setOpen(false)} className="mt-2 inline-flex text-sm font-semibold text-action underline">Open source record <ArrowRight className="ml-1 h-4 w-4" /></Link>}</div>)}</div>}
                    {message.links && message.links.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-line/70 pt-2">
                        {message.links.map((item) => (
                          <li key={item.kind + '-' + item.to}>
                            <Link to={item.to} onClick={() => setOpen(false)} className="block rounded-control p-2 hover:bg-sky-soft/70">
                              <span className="block text-sm font-semibold text-action">{item.title}</span>
                              <span className="block text-xs text-muted">{item.detail}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    {message.nextAction && message.role === 'assistant' && <div className="mt-3 border-t border-line/70 pt-3"><p className="text-xs font-semibold text-muted">Next step</p><Link to={message.nextAction.route} onClick={() => setOpen(false)} className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-action underline">{message.nextAction.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link></div>}
                    {message.source && <p className="mt-2 text-[0.68rem] leading-4 text-muted">{message.source}</p>}
                  </div>
                ))}
                {busy && <p className="rounded-control bg-paper px-3 py-2 text-sm text-muted">Checking the Manual and MODE guidance…</p>}
              </div>
              {messages.length === 1 && (
                <div className="flex flex-wrap gap-2 border-t border-line px-3 py-2">
                  {QUICK_QUESTIONS.map((question) => (
                    <button key={question} type="button" onClick={() => setDraft(question)}
                      className="min-h-9 rounded-full border border-line px-3 text-left text-xs text-muted hover:bg-sky-soft/60">{question}</button>
                  ))}
                </div>
              )}
              <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-3">
                <input ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)}
                  maxLength={300} placeholder="Ask about a screen, SOP, form or process…"
                  aria-label="Ask MODE Intelligence" className="min-h-11 min-w-0 flex-1 rounded-control border border-line bg-paper px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" />
                <button type="submit" disabled={!draft.trim() || busy} aria-label="Send question"
                  {...tip('Search local MODE guidance and your available Manual catalogue')}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control bg-action text-on-action disabled:opacity-40"><Send className="h-4 w-4" aria-hidden /></button>
              </form>
              <p className="px-3 pb-3 text-[0.68rem] leading-4 text-muted">Local assistant only. It does not contact a paid AI service, issue warnings, approve records or replace the approved Manual.</p>
            </>
          )}
        </section>
      )}
    </>
  );
}
