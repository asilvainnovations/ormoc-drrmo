## Summary

Makes the Systems Diagnosis Workbench publication-consistent with the *Situational Analysis and Systems Diagnosis Report* (Deliverable 2) and restructures its reading flow.

### Changes

- **“Access the Report” navigation** — new accent button in the workspace nav-actions (next to *Export Action Matrix CSV*) and a footer site-nav link, both wired to `/situational-analysis-systems-diagnosis-report.pdf` (stable URL; the file ships in this PR — CC BY 4.0, v1.2 render; will be swapped for the v1.0 FINAL file when released, no HTML change needed).
- **Reading flow** — the *How to Read These Diagrams: Six Core Building Blocks* primer moves from before the IAT Scorecards to directly above the workbench tabs (01 Systems Archetypes & CLDs / 02 Meadows Leverage Points → SOPs / 03 Behavior Over Time / 04 CResT Iceberg & 10-Chapter Matrix), so the guide reads as an on-ramp to the four views.
- **Styles** — `public/styles/tokens.css` and `public/styles/public-accessibility.css` copied from `src/styles/` and linked in `<head>` (before the inline `<style>`, so page tokens keep precedence). `src/styles/index.css` is intentionally **not** linked: it is Tailwind v3 source (`@tailwind`/`@apply`) consumed by the SPA at build time.
- **Patch tooling** — `tools/patch-systems-diagnosis.py`: idempotent, anchor-asserted string patcher for the HTML (re-runnable, fails loudly if the page markup drifts).

### Consistency with the report

All published values already match the report: IMI 1.98 (2.00 adj.), Mandatory compliance 32.9% (33.3% adj.), Interface Index 1.41, 29 + 2 high-priority gaps, four evidenced archetypes, SOP 4-05 as the ICS–EOC boundary, Kim & Anderson (1998) for the eight-archetype explorer.

### Test plan

- [ ] `/systems-diagnosis.html` — *Access the Report* opens the PDF in a new tab
- [ ] Reading guide renders directly above the four workbench tabs; tab switching unaffected
- [ ] No 404s for `/styles/tokens.css`, `/styles/public-accessibility.css`
- [ ] `npm run build` still passes (public/ assets copied verbatim)
