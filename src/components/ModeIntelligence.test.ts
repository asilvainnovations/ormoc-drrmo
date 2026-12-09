import { describe, expect, it } from 'vitest';
import { matchGuidance } from './ModeIntelligence';

describe('MODE Intelligence local guidance', () => {
  it('recognises an offline authority-action question', () => {
    expect(matchGuidance('Can I change the EOC level if there is no internet?')?.id).toBe('offline');
  });

  it('distinguishes EOC activation from a legal declaration', () => {
    expect(matchGuidance('Does EOC activation declare a State of Calamity?')?.id).toBe('authority');
  });

  it('explains the controlled SOP vocabulary', () => {
    expect(matchGuidance('What is the difference between an SOP and a protocol?')?.id).toBe('sop-vs-template');
  });

  it('recognises the offline EOC-level question in ordinary wording', () => {
    expect(matchGuidance('Can I change the EOC level while offline?')?.id).toBe('offline');
  });

  it('answers the SOP and protocol question before presenting source references', () => {
    const answer = matchGuidance('What is the difference between an SOP and a protocol?')?.answer ?? '';
    expect(answer.startsWith('In practical EOC work,')).toBe(true);
    expect(answer).toContain('an SOP (Standard Operating Procedure) describes the agreed steps');
    expect(answer).toContain('A protocol sets out the rules, conditions, standards or coordination requirements');
    expect(answer).toContain('the excerpts do not formally define the difference');
    expect(answer).not.toContain('Here is the most relevant wording I found');
  });

  it('does not invent guidance for an unknown question', () => {
    expect(matchGuidance('How much rain will fall tomorrow?')).toBeNull();
  });
});
