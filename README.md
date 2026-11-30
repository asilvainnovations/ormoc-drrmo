# MODE Systems Diagnosis — PR Bundle

Target repo: `asilvainnovations/ormoc-drrmo` · Page: `public/systems-diagnosis.html`
Live at: https://www.mode-cddrmo-ormoc.online/systems-diagnosis.html

## What this bundle contains

| Path in bundle | Destination in repo | Purpose |
|---|---|---|
| `tools/patch-systems-diagnosis.py` | `tools/patch-systems-diagnosis.py` | Idempotent patcher: nav item, guide move, CSS links |
| `public/styles/tokens.css` | `public/styles/tokens.css` | Plain-CSS design tokens (safe to link statically) |
| `public/styles/public-accessibility.css` | `public/styles/public-accessibility.css` | Reduced-motion / dyslexia controls (plain CSS) |
| `public/situational-analysis-systems-diagnosis-report.pdf` | same | The Situation Analysis & Systems Diagnosis report (PDF, CC BY 4.0) served at a stable URL |
| `PR_BODY.md` | — | Ready-to-paste pull-request description |

> `src/styles/index.css` is **not** copied on purpose: it is Tailwind v3 source
> (`@tailwind`, `@apply`, package `@import`s) and cannot be `<link>`ed by a browser.
> The SPA already consumes it at build time via `src/main.tsx`; the static page keeps
> its equivalent inline tokens, which win the cascade because the inline `<style>`
> follows the two new `<link>` tags.

## Apply & open the PR (two minutes)

```bash
cd ormoc-drrmo
git checkout main && git pull
git checkout -b feat/systems-diagnosis-report-nav

# copy bundle files into the working tree
cp -r /path/to/mode-systems-diagnosis-pr/tools ./tools
cp -r /path/to/mode-systems-diagnosis-pr/public/styles ./public/styles
cp /path/to/mode-systems-diagnosis-pr/public/situational-analysis-systems-diagnosis-report.pdf ./public/

# apply the HTML edits (idempotent; safe to re-run)
python tools/patch-systems-diagnosis.py

# review the diff
git diff public/systems-diagnosis.html

git add public/systems-diagnosis.html public/styles tools/patch-systems-diagnosis.py         public/situational-analysis-systems-diagnosis-report.pdf
git commit -m "feat(systems-diagnosis): Access the Report nav, guide reorder, tokens/a11y styles"
git push -u origin feat/systems-diagnosis-report-nav
gh pr create --title "feat(systems-diagnosis): Access the Report nav, guide reorder, style wiring" --body-file PR_BODY.md
```

(If `gh` is not installed: open the branch on github.com and press “Compare & pull request”, pasting `PR_BODY.md`.)

## Changes applied by the patch script

1. **“Access the Report” navigation** wired to `/situational-analysis-systems-diagnosis-report.pdf`
   (stable URL — swap the PDF file later when v1.0 FINAL ships, no HTML change needed):
   - accent button with `file-text` icon in the workspace nav-actions, beside *Export Action Matrix CSV*
   - footer site-nav link after *User Guide*
2. **Reading-guide reorder**: the “How to Read These Diagrams: Six Core Building Blocks”
   `<details>` primer moves from before the IAT Scorecards to immediately above the
   workbench tab strip (01 Systems Archetypes & CLDs / 02 Meadows Leverage Points → SOPs /
   03 Behavior Over Time / 04 CResT Iceberg & 10-Chapter Matrix).
3. **Stylesheet links** in `<head>`: `/styles/tokens.css` then `/styles/public-accessibility.css`
   (placed before the inline `<style>` so page-specific tokens keep precedence).

## Verification after deploy

- `/systems-diagnosis.html` shows *Access the Report* in the top nav → opens the PDF in a new tab.
- “How to Read These Diagrams” renders directly above the four workbench tabs.
- No console 404s for `/styles/tokens.css` or `/styles/public-accessibility.css`.
