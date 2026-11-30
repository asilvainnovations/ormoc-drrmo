# MODE — Ormoc City DRRMO and EOC Manual of Operations Platform

**MODE** is the *Manual of Operations for the DRRMO and EOC*: a mobile-first, installable, offline-capable Progressive Web App for the City Government of Ormoc.

The platform helps authorised City staff assess institutional capacity, work with the integrated Manual, trace requirements, coordinate DRRM processes and support EOC operations. The approved Manual, valid City issuances and competent agency warnings remain authoritative; MODE is their digital companion, not a replacement.

## Current workspace (1.36.1 baseline)

Phone navigation: **Today → Validation → EOC → DRRM → Library → Vault** (Vault is role-restricted). On wider screens, Assess and Tools are also available in the side navigation. Search opens from the status band or with **Ctrl+K / ⌘K**. The workspace also provides a guided tour and browser-local MODE Intelligence.

| Area | Purpose |
|---|---|
| Today | Role-aware dashboard, source freshness, priority indicators and assigned actions |
| Validation | Manual review register, decision register, workshop follow-through and evidence-based closure |
| EOC | Operational level, append-only logbook, SitReps, resource requests, coordination and anticipatory-action records |
| DRRM | Workflows, protocols and forms grouped by DRRM thematic area |
| Library | Controlled Manual text, chapters, annexes, traceability and version lifecycle |
| Vault | Restricted reference documents and evidence catalogue |
| Assess | Institutional Assessment Tool and supporting evidence |
| Tools | ICS exercise, continuity planning, readiness and evacuation/camp tools |
| RACI / EOC assessment | Responsibility matrices and capability assessment |

See the [MODE User Guide](/mode-user-guide.html) and [GOLD platform overview](/mode-overview.html).

## Architecture

- **Client:** Vite 5, React 18, TypeScript strict, Tailwind CSS 3, React Router 6.
- **Local data:** Dexie 4 / IndexedDB. Screens read from the device's copy and ordinary offline-capable changes use a transactional local save/outbox.
- **Backend:** Supabase Auth, Postgres, PostgREST, Row Level Security, Storage and Realtime.
- **Rules:** business rules live in SQL; TypeScript domain functions mirror SQL and require parity/unit tests.
- **PWA:** service worker and installable manifest. The Manual text and key app pages are available offline after the device has loaded the relevant assets.
- **Time:** legal clocks use server time and display in `Asia/Manila`.

There is **no custom application server and no edge-function layer**. Do not add one without an accepted architecture decision record.

### Offline and authority boundary

Ordinary entries are saved locally and sent by the sync engine when the connection returns. Review the sync state before signing out or clearing browser data. Authority actions—such as EOC level changes, approval, declaration steps, disbursement and role grants—require a live connection and are never queued for later execution.

## Data protection and governance

- Supabase RLS and server-side guards enforce access; UI visibility is not an authority grant.
- A new account reads no City data until an administrator assigns an approved role.
- Do not record names of evacuees, patients or informants. Use aggregate counts; blank means not reported, not zero.
- Approved Manual versions, validated records, approved SitReps, closed protocol runs and other controlled records remain protected by database guards.
- EOC activation is distinct from a State of Calamity or State of Imminent Disaster declaration. MODE does not create statutory authority.
- Official PAGASA, PHIVOLCS, MGB and other competent-agency products retain their meaning and authority.

## Local development

Requirements: Node.js **26.x** and npm. A configured Supabase project is required; there is no demo mode.

```bash
npm ci
cp .env.example .env
# Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for a City-approved
# development or training project. Do not use the production project for training.
npm run dev
```

Open the Vite address printed in the terminal (normally `http://localhost:5173`).

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start local development server |
| `npm run typecheck` | Run TypeScript project checks |
| `npm test` | Run Vitest unit and parity tests |
| `npm run build` | Typecheck and create production build in `dist/` |
| `npm run check` | Typecheck, unit tests and production build |
| `npm run test:db` | Rebuild local Postgres and run SQL rule/security checks |
| `npm run test:it` | Run PostgREST integration tests |
| `npm run test:e2e` | Run Playwright journeys, accessibility and offline tests |
| `npm run seed:generate` | Regenerate reference seeds from controlled workbooks |
| `npm run seed:operational` | Generate one-time operational seed files |

Database suites require the local Postgres/Supabase test environment. Integration tests additionally require the PostgREST binary. End-to-end checks require the configured local database and Playwright browsers. Never describe a suite as passed unless it has actually run.

## Developer API reference

MODE does not expose a separate custom REST API. The browser uses Supabase services directly:

- **Auth:** Supabase Auth session and role-aware application bootstrapping.
- **PostgREST:** table/view access under RLS; SQL migrations own policies and business rules.
- **RPC:** controlled operations such as `callOnline()`/approved RPCs for authority actions.
- **Storage:** private evidence and vault buckets through signed, time-limited URLs.
- **Realtime:** event notifications for selected operational records; local IndexedDB remains the screen read model.

See [docs/api-reference.md](docs/api-reference.md) for table flows, write/sync conventions, RPC and Storage patterns. See [docs/system-design.md](docs/system-design.md), [docs/design-system.md](docs/design-system.md), [ADRs](docs/adr/README.md), [DEPLOY.md](DEPLOY.md) and [SECURITY.md](SECURITY.md).

## Project layout

```
src/components/     Shared shell, controls, accessibility and help
src/domain/         TypeScript mirrors of SQL business rules
src/features/       Screens by feature (public, home, assessment, library, DRRM, EOC, vault, tools, settings)
src/lib/             Auth, Dexie, save/outbox, sync, time and configuration
supabase/migrations/ Schema, RLS, triggers, RPCs and views
supabase/seed/       Reference and operational seed data
supabase/tests/      SQL rule and security tests
reference/           Controlled workbooks, legal sources and Manual drafts
scripts/              Seed, test, manual split and asset utilities
docs/                 System design, design system, API and ADRs
e2e/                  Playwright scenarios
tests/integration/    PostgREST integration suite
```

## Release and ownership

Work on an implementation branch. Keep `main` protected from direct feature changes, add/extend tests, obtain review and use the repository's release workflow. Training uses a separate Supabase project. The City Government of Ormoc owns the application code and data; changes affecting legal policy, role authority, privacy or operational thresholds require City review.

