# MODE 1.37.0 — proposed release notes

**Status:** review branch; not merged.  
**Base:** `main` at `3c194c4`, 29 November 2026.

## Included
- Rebuilt mobile-first User Guide and GOLD platform overview, designed for the existing offline-capable PWA.
- Browser-local MODE Intelligence with curated guidance and links into the device Manual/protocol/form catalogue.
- Guided tour across Today, Validation, EOC, DRRM, Library, Vault (role-aware), Assess, Tools, Settings and Notifications.
- Expanded command search for Validation, RACI, EOC capability, Sync and Notifications.
- Compact accessibility toolbar moved away from the assistant, with language and in-app notification shortcuts.
- Contact route to the existing MODE support mailbox.
- Updated accessibility and cookies policy content.
- Optional public-page GTM/GA4 integration, disabled until City approval and visitor opt-in.
- jsdom storage setup to address the current Node test-runner localStorage regression.

## Review and apply
1. Install with `npm ci` and inspect the branch.
2. Set browser-safe Supabase configuration for a separate training/test project.
3. Run typecheck, unit, build, SQL, integration and end-to-end suites that the environment supports.
4. Review public pages on phone and desktop; test themes, keyboard access and offline cache.
5. Obtain City Legal Office/DPO review before enabling analytics. Both flags remain false by default.
6. Have local reviewers validate translated interface labels. The Manual/legal references remain English.
7. Do not apply production database migrations or environment changes from this PR; none are included.
