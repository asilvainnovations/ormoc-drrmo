# ADR-047: Local workspace assistance and accessibility entry points

- Status: Proposed
- Date: 30 November 2026
- Scope: Authenticated MODE workspace

## Context
Staff need plain-language help and a guided tour. Sending local operational data to a paid external AI service would introduce unnecessary cost and governance risk.

## Decision
Provide browser-local MODE Intelligence with curated platform guidance and a guided tour. It may search only the existing local Manual, protocol/workflow and form catalogue. It does not read person-level operational records, call an external model, issue warnings, make statutory decisions, approve records or override the controlled Manual. Unknown questions receive a no-match response and referral to the responsible City office.

Make the accessibility toolbar a compact, dismissible icon separate from the assistant. Provide direct access to existing text-size, contrast, plain-font and reduced-motion settings, language preferences (English, Filipino and Ormocanon) and in-app notification preferences. Language selection applies to selected interface chrome; controlled Manual text, legal citations and tooltips remain in English.

## Consequences
- No paid AI API, application server, edge function or new operational-data transfer is introduced.
- Guidance and route mappings need review when the workspace changes.
- Deterministic search remains the catalogue search; Intelligence adds natural-language help and explanations.
- No independent formal accessibility audit has been completed.
