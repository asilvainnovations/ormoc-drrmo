import { describe, expect, it } from 'vitest';
import { excerptFor, scoreLocalDocument, extractTextFromHtml, findSectionHeading, extractiveSummary, expandQueryTokens } from './localKnowledge';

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

  it('rejects passages with insufficient query-term coverage', () => {
    expect(scoreLocalDocument('flood landslide tsunami volcano earthquake', source)).toBe(0);
  });
});
