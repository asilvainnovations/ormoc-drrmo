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

  it('recognises a plain-language SOP and protocol comparison', () => {
    expect(matchGuidance('What is the difference between an SOP and a protocol?')?.id).toBe('sop-vs-template');
  });

  it('does not invent guidance for an unknown question', () => {
    expect(matchGuidance('How much rain will fall tomorrow?')).toBeNull();
  });
});
