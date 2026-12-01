import { describe, expect, it } from 'vitest';
import { excerptFor, scoreLocalDocument, extractTextFromHtml, findSectionHeading, extractiveSummary, expandQueryTokens, refreshKnowledgeIndex, searchLocalKnowledge } from './localKnowledge';
import { db } from '@/lib/db';

const source = {
  title: 'EOC Activation and Escalation',
  locator: 'Integrated Manual · Chapter 4 · Approved Version 3',
  body: 'The EOC activation process requires the Emergency Operations Center to be activated in accordance with the approved City EOC Executive Order. The designated authority determines the operational level and records the decision in the EOC logbook.',
};

describe('browser-local MODE retrieval', () => {
  it('ranks a relevant passage above an unrelated document', () => {
    const relevant = scoreLocalDocument('Where is EOC activation described?', source);
    const unrelated = scoreLocalDocument('What is the earthquake landslide tsunami procedure?', {
      title: 'Procurement Procedures', locator: 'Administrative Manual',
      body: 'Purchase requests require budget certification and procurement review.',
    });
    expect(relevant).toBeGreaterThan(0);
    expect(unrelated).toBe(0);
  });

  it('does not return a score for an empty or stop-word-only query', () => {
    expect(scoreLocalDocument('what is it', source)).toBe(0);
    expect(scoreLocalDocument('   ', source)).toBe(0);
  });

  it('keeps excerpts aligned to the original source text', () => {
    const excerpt = excerptFor(source.body, ['activated', 'authority']);
    expect(excerpt).toContain('activated');
    expect(excerpt).toContain('approved City EOC Executive Order');
  });

  it('summarises by selecting only verbatim matching source sentences', () => {
    const summary = extractiveSummary(source.body, ['activation', 'authority']);
    expect(summary).toContain('The EOC activation process requires');
    expect(summary).toContain('The designated authority determines');
  });

  it('returns the nearest Markdown section heading for a citation', () => {
    const markdown = `# Chapter 4

## EOC Activation
The EOC activation process is described here.`;
    expect(findSectionHeading(markdown, ['activation'])).toBe('EOC Activation');
  });

  it('strips scripts and navigation from imported HTML', () => {
    expect(extractTextFromHtml('<html><body><nav>Menu</nav><main>Approved procedure</main><script>secret()</script></body></html>')).toBe('Approved procedure');
  });

  it('expands everyday wording into Manual search terms without changing the displayed source text', () => {
    const terms = expandQueryTokens('Can I switch the EOC level without internet?');
    expect(terms).toContain('activation');
    expect(terms).toContain('connection');
    expect(scoreLocalDocument('Can I switch the EOC level without internet?', source)).toBeGreaterThan(0);
  });


  it('indexes only approved protocols, workflows and forms alongside the approved Manual', async () => {
    await Promise.all([db.moo_documents.clear(), db.moo_versions.clear(), db.protocol_templates.clear(),
      db.protocol_steps.clear(), db.form_templates.clear()]);
    await db.protocol_templates.bulkPut([
      { id: 'p-approved', version: 1, document_id: null, code: 'SOP-TEST-P', title: 'Flood Response Protocol', purpose: 'Coordinate immediate flood response', trigger_text: 'Official flood warning', owner_role: 'eoc_manager', category: 'eoc', status: 'approved', template_rev: 2, kind: 'protocol', sop_ref: 'SOP 4-01', process_owner: 'CDRRMO Operations' },
      { id: 'w-approved', version: 1, document_id: null, code: 'WF-TEST', title: 'Recovery Planning Cycle', purpose: 'Coordinate recovery planning across offices', trigger_text: null, owner_role: 'cdrrmo_head', category: 'recovery', status: 'approved', template_rev: 1, kind: 'workflow' },
      { id: 'p-draft', version: 1, document_id: null, code: 'SOP-DRAFT', title: 'Draft Tsunami Procedure', purpose: 'Unapproved test content', trigger_text: null, owner_role: 'eoc_manager', category: 'eoc', status: 'draft', template_rev: 1, kind: 'protocol' },
    ]);
    await db.protocol_steps.put({ id: 'step-p1', version: 1, template_id: 'p-approved', seq: 1, instruction: 'Confirm the official flood warning and notify the EOC Manager.', is_critical: true, requires_note: true, due_offset_minutes: null });
    await db.form_templates.put({ id: 'f-approved', version: 1, code: 'FRM-TEST', title: 'Flood Impact Report', purpose: 'Record verified flood impacts', document_id: null, schema: { fields: [{ key: 'barangay', label: 'Affected barangay', type: 'text', required: true }] }, status: 'approved', rev: 1 });
    await db.form_templates.put({ id: 'f-draft', version: 1, code: 'FRM-DRAFT', title: 'Draft Evacuee Register', purpose: 'Draft only', document_id: null, schema: { fields: [] }, status: 'draft', rev: 1 });

    await refreshKnowledgeIndex();
    const protocol = await searchLocalKnowledge('What does the flood response protocol require?', 5);
    const workflow = await searchLocalKnowledge('How is recovery planning coordinated across offices?', 5);
    const form = await searchLocalKnowledge('Where is the flood impact report form?', 5);
    const draft = await searchLocalKnowledge('Draft tsunami procedure', 5);
    expect(protocol.some((hit) => hit.doc.source === 'protocol' && hit.doc.body.includes('Confirm the official flood warning'))).toBe(true);
    expect(workflow.some((hit) => hit.doc.source === 'workflow')).toBe(true);
    expect(form.some((hit) => hit.doc.source === 'form' && hit.doc.status === 'approved')).toBe(true);
    expect(draft).toHaveLength(0);
  });

  it('rejects passages with insufficient query-term coverage', () => {
    expect(scoreLocalDocument('flood landslide tsunami volcano earthquake', source)).toBe(0);
  });
});
