# MODE — Manual of Operations for the DRRMO and EOC

**Ormoc City Disaster Risk Reduction and Management Office (CDRRMO)**  
**City Government of Ormoc · Republic of the Philippines**

| | |
|---|---|
| **Product** | Mobile-first, offline-capable Progressive Web App |
| **Version** | 1.36.1 (`package.json`) |
| **Repository** | https://github.com/asilvainnovations/ormoc-drrmo |
| **Production site** | https://www.mode-cddrmo-ormoc.online |
| **Backend region** | Supabase `ap-northeast-1` (Tokyo) — project `jmctsspadywjcbbqwweh` ([ADR-021](docs/adr/021-production-region-tokyo.md)) |
| **License** | Apache License 2.0 (see [LICENSE](LICENSE)) |
| **Owner** | City Government of Ormoc (code and data) |

The platform **supports** the approved CDRRMO Manual of Operations (MOO) and the EOC Manual. It is not a substitute for those legal documents. The approved manuals govern.

---

## 1. Purpose

MODE does four jobs for the City:

1. **Assess** — Institutional Assessment Tool (IAT): 140 indicators, evidence-gated scoring, maturity bands, action plan.
2. **Write and trace** — Library of manual chapters, SOPs, protocols, workflows and forms linked to master requirements (MR-01–MR-18) and IAT indicators.
3. **Run** — Point-of-action protocols and multi-office workflows with owners, timings and an audit trail.
4. **Operate** — Emergency Operations Center and anticipatory action under RA 10121, RA 12287 and its IRR (14 Sep 2026), NDRRMC Memo 131 s. 2018, and DILG VIII SitRep practice.

It is designed for low-bandwidth, intermittent connectivity, mobile-first use in the field and in the OpCen, with **local-first** data capture and server authority actions only when online.

---

## 2. What you get (modules)

| Area | Route prefix | What it does |
|---|---|---|
| **Today / Home** | `/` (signed-in) | Daily operational picture and entry points |
| **IAT (Assess)** | `/assess` | Institutional Assessment Tool cycles, evidence, scoring |
| **Library** | `/library` | Manual chapters, SOP versions, traceability |
| **DRRM** | `/drrm` | Protocols, workflows, forms (controlled vocabulary, ADR-019) |
| **EOC** | `/eoc` | Board, coordination, logbook, SitReps, roster, requests, resources, barangays, scenarios |
| **Geo-COP** | `/eoc/map` | Live operational map layers and reference maps |
| **Hazard Maps** | `/eoc/hazard-maps` | City hazard-map sheets, identify, themes |
| **GeoRaM** | `/eoc/georam` | Geospatial & rapid mapping intelligence: City basemap, OCHA barangays, CSWD districts, City-list evacuation centres, links into hazard/risk ([ADR-049](docs/adr/049-georam-intelligence-sdn.md)) |
| **Risk** | `/eoc/risk` | DDRiVE city/barangay risk intelligence |
| **Anticipatory action** | `/eoc/aa` | PDRA, State of Imminent Disaster, AA checklist and funds (RA 12287) |
| **Vault** | `/vault` | Controlled issuances and evidence (supersede, never hard-delete) |
| **Tools** | `/tools` | ICS simulator, PSCP workbench, Gawad KALASAG self-check, ECHO (local-only where designed) |
| **RACI** | `/raci` | Responsibility matrix workbench |
| **EOC capability** | `/eoc-assessment` | EOC capability assessment checklist |
| **Governance** | `/governance` | Manual review / validation workspace, stakeholders, workshop |
| **Settings** | `/settings` | Account, roles, about, policies |
| **Public site** | `/about`, `/faq`, `/support`, policies | City-facing pages without sign-in |

**Controlled vocabulary (do not blur):**

| Term | Meaning |
|---|---|
| **SOP** | Controlled manual text (who does what, on what authority) |
| **Protocol** | Point-of-action checklist during an event or duty shift |
| **Workflow** | Multi-office management cycle over days or months |
| **Form** | Record that closes a step and becomes evidence |

Never label a template an “SOP” unless it is the controlled manual text.

---

## 3. Architecture (invariants)

```
React screens  ──read──►  IndexedDB (Dexie)
       │                      ▲
       │ write via store.save()│ pull (keyset + overlap)
       ▼                      │
   outbox ──push FIFO──► PostgREST / Supabase Postgres
                              │
                    RLS + SECURITY DEFINER helpers
                    triggers (touch_row, audit, guards)
                    Realtime nudges for EOC tables
```

| Rule | Why |
|---|---|
| **Local-first (ADR-003)** | Screens read only from Dexie. Never block the UI on the network for capture. |
| **Rules in SQL; TypeScript mirrors (ADR-005)** | Business rules live in migrations, RLS and guards. TS domain modules stay in parity with tests. |
| **Optimistic concurrency** | Editable rows carry `version`. Stale writes raise SQLSTATE `PT409` (HTTP 409). |
| **Authority actions online-only (ADR-006)** | EOC level, approvals, declarations, disbursements, role grants use `callOnline()` — never queued. |
| **Server-stamped columns never sent** | Who/when, sequence, deadlines: listed in `omit` in `src/lib/tables.ts`. |
| **Privacy by schema (RA 10173)** | No columns for names of evacuees, patients or informants. Barangay figures are counts; blank stays null, never coerced to 0. |
| **Immutability** | Approved versions, validated responses, approved SitReps/requests, closed runs, declarations and disbursements are locked. |
| **Ten roles (ADR-004)** | Enforced in RLS and triggers, not only in the UI. |
| **CSP and hosting** | CSP is narrowed to the City’s Supabase project host, not `*.supabase.co`. Production is Tokyo (ADR-021). |

**Stack (pinned in `package.json`):** Vite 5, React 18, TypeScript strict, Tailwind 3, React Router 6, Dexie 4, Zod, MapLibre, Protomaps/PMTiles, Vite PWA, Supabase (Postgres + Auth + Storage + Realtime). Node **26.x**.

No custom application server and no edge functions for business rules.

---

## 4. Environment and wiring (correct configuration)

### 4.1 Required browser variables

Copy `.env.example` → `.env` locally. On Vercel: **Project → Settings → Environment Variables → Production**, then redeploy.

| Variable | Required | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | **Yes** | Production: `https://jmctsspadywjcbbqwweh.supabase.co` (no trailing slash) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | **Yes** | Publishable key (`sb_publishable_…`). Safe in the browser; RLS protects data. Older projects may use `VITE_SUPABASE_ANON_KEY` |
| `VITE_SITE_URL` | No | Default production public origin: `https://www.mode-cddrmo-ormoc.online` |

**Never** put a service-role key, database password, or OAuth client secret in any `VITE_` variable or in Git.

### 4.2 Hosting wiring

| Layer | Production setting |
|---|---|
| **Front end** | Vercel (see `vercel.json`: SPA rewrites, security headers, CSP locked to Tokyo project) |
| **Database / Auth / Storage / Realtime** | Supabase project `jmctsspadywjcbbqwweh`, region `ap-northeast-1` |
| **Basemap** | City PMTiles served from the approved public basemap path / bucket |
| **Barangay geometry** | `/geo/ormoc-barangays.geojson` (OCHA COD-AB, PSGC-keyed) |
| **Training / workshops** | **Separate** Supabase project — never production |

CSP `connect-src` must include only:

- `https://jmctsspadywjcbbqwweh.supabase.co`
- `wss://jmctsspadywjcbbqwweh.supabase.co`

If the project ref changes, update **both** the env vars and `vercel.json` CSP in the same change.

**Static public pages** (`public/*.html`: Overview, User Guide, Systems Diagnosis, Validation, 404) share one header and
footer with the React public site. The shell is in `scripts/public-shell/` and `public/site/` (fonts in `public/fonts/`).
To change the menu, edit `scripts/public-shell/header.html`, run `python3 scripts/sync_public_shell.py`, and match the
React header in `src/features/public/PublicPages.tsx`. Under the CSP these pages may not use inline scripts, inline
event handlers or files from other sites; `src/lib/staticPagesCsp.test.ts` checks every `.html` in `public/`. Pages
retired on 9 Dec 2026 are in `legacy/public-pages/` and redirect to their app screens.

### 4.3 Local development

```bash
# Prerequisites: Node 26.x, Git
git clone https://github.com/asilvainnovations/ormoc-drrmo.git
cd ormoc-drrmo
cp .env.example .env   # set VITE_SUPABASE_URL and publishable key (training project preferred)
npm install
npm run dev            # Vite dev server
```

Useful scripts:

| Script | Purpose |
|---|---|
| `npm run dev` | Local SPA |
| `npm run typecheck` | TypeScript project build check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | `tsc -b && vite build` |
| `npm run check` | typecheck + unit + build |
| `npm run test:db` | SQL rules and security suite |
| `npm run test:it` | Integration (sync / PostgREST) |
| `npm run test:e2e` | Playwright end-to-end |
| `npm run seed:generate` | Rebuild reference seed parts from workbooks |
| `npm run seed:operational` | Operational seed generators |

---

## 5. Database and reference data

- Migrations live in `supabase/migrations/` (timestamped; **never edit an applied migration**).
- Seed parts live in `supabase/seed/parts/`; operational seeds in `supabase/seed/operational/`.
- Apply order and environment steps: **[DEPLOY.md](DEPLOY.md)**.
- SQL security and rule checks: `supabase/tests/` (run via `npm run test:db`).
- Reference workbooks and legal sources: `reference/` (exactly **one** active IAT workbook).

Authoritative geometry and registers used by EOC / GeoRaM:

- OCHA barangay boundaries (PSGC)
- City hazard / context map sheets ([ADR-028](docs/adr/028-hazard-map-layers.md))
- CSWD district assignment crosswalk (`src/features/eoc/cswdDistricts.ts`) — **assignment only**, not catchments ([ADR-049](docs/adr/049-georam-intelligence-sdn.md))
- Official CDRRMO evacuation-centre list (`src/data/evacuationSites.ts`) and synced `evacuation_centers` table

---

## 6. Security and privacy

Read **[SECURITY.md](SECURITY.md)** and **[DEPLOY.md](DEPLOY.md)** before any production change.

Summary:

- Open sign-up; **no role ⇒ no rows** (`app.is_active_user()` and RLS).
- Ten roles enforced in the database.
- Row Level Security on application tables; minimum grants; no delete on legal/financial records where policy requires immutability.
- Authority actions require a live connection.
- No personal names of affected persons in schema or free-text guidance.
- Content-Security-Policy, HSTS, and related headers are set in `vercel.json`.
- Cross-border processing (Tokyo) is a City decision recorded under ADR-002 / ADR-021; DPO review is required for production use.

Report vulnerabilities privately to the City ICT / DPO channel documented in SECURITY.md — do not open public issues for active exploits.

---

## 7. Documentation map

| Document | Use |
|---|---|
| [DEPLOY.md](DEPLOY.md) | End-to-end deployment, migrations, seeds, handover |
| [SECURITY.md](SECURITY.md) | Security model, keys, incident notes |
| [docs/system-design.md](docs/system-design.md) | Architecture and domain model |
| [docs/design-system.md](docs/design-system.md) | UI tokens, accessibility, print |
| [docs/adr/](docs/adr/) | Architecture Decision Records (001–049+) |
| [docs/api-reference.md](docs/api-reference.md) | API / RPC surface notes |
| [docs/runbook-backup-restore.md](docs/runbook-backup-restore.md) | Backup and restore |
| [MODE-User-Guide.md](MODE-User-Guide.md) | Operator-oriented user guide |
| [LICENSE](LICENSE) | Apache 2.0 |

Key ADRs for operators and integrators:

- ADR-001 Stack  
- ADR-003 Local-first sync  
- ADR-004 Roles  
- ADR-005 Rules in SQL  
- ADR-006 Authority actions online-only  
- ADR-019 Controlled vocabulary  
- ADR-021 Production region (Tokyo)  
- ADR-028 Hazard map layers  
- ADR-038 SitRep (DILG VIII)  
- ADR-049 GeoRaM intelligence / SDN (Accepted)

---

## 8. Release discipline

1. **Prefer git push** over GitHub web upload (web upload drops dotfiles, truncates large binaries, flattens history).
2. Keep `main` green: `npm run check` must pass before merge.
3. Tag releases: `git tag -a v1.x.y -m "…"` and publish a GitHub Release with notes.
4. Record “To x.y” steps in DEPLOY.md when behaviour or migrations change.
5. One IAT workbook only under `reference/`.
6. Training workloads use a **training** Supabase project, never production.

Handover packages (when used) should contain only changed paths, a delete list if needed, and ordered apply steps — not a full repo dump.

---

## 9. Accessibility and offline

- Target: WCAG 2.1 AA; mobile-first controls (≥44 px targets where applicable).
- PWA install and offline capture for designed flows; authority actions still require connectivity.
- Time display: Asia/Manila for legal clocks; server time is authoritative when device clocks drift outside the allowed window.
- Working figure for barangays: **85** (PSA PSGC baseline used in platform geometry). Any 110-count list is obsolete pending City reconciliation of the master list.

---

## 10. Regulatory anchors (encoded, not reinvented)

| Instrument | Platform use |
|---|---|
| RA 10121 + IRR | CDRRMO mandate, LDRRMF, roles |
| RA 12287 + IRR (14 Sep 2026) | PDRA, State of Imminent Disaster, AA funding rules |
| NDRRMC Memo 131 s. 2018 | EOC alert levels, activation |
| DILG VIII SitRep practice | SitRep fields, cut-offs, confirmed vs for-validation |
| RA 10173 | Privacy by schema and retention guidance via DPO |
| Sphere Handbook 2018 (shelter) | Optional **local** planning worksheet reference only in GeoRaM — not a City occupancy standard |

Legal PDFs in `reference/` may be scans; contested readings are stored as parameters (e.g. `aa_rules`) and flagged for City Legal / OCD confirmation rather than hard-coded guesses.

---

## 11. Support and ownership

| Role | Responsibility |
|---|---|
| **City Government of Ormoc** | Owner of code, data, production accounts and keys after turnover |
| **CDRRMO / EOC** | Operational use, validation of manual content, field registers |
| **City ICT** | Hosting, keys, backups, account administration (`admin` role) |
| **City DPO / Legal** | Privacy notice, cross-border record, policy text |
| **Local IT contractor** | Day-to-day maintainability: plain SQL, common TypeScript, runbooks in this repo |

For deployment and first go-live, follow **[DEPLOY.md](DEPLOY.md)** section by section. For day-to-day operation, use **[MODE-User-Guide.md](MODE-User-Guide.md)**.

---

## 12. Quick health check (production)

After deploy or migration:

1. Sign in with a role-bearing account → Today loads without console CSP/network errors to foreign Supabase hosts.
2. Offline: open DevTools → Network offline → capture a logbook or barangay figure → item appears in outbox; restores on reconnect.
3. Authority: EOC level change fails cleanly offline (`NeedsConnectionError` path), succeeds online and audits.
4. Geo: `/eoc/georam` shows City-list centres and CSWD districts; `/eoc/hazard-maps` loads sheets.
5. `npm run check` green on the commit that is live.

---

*MODE is built for the City Government of Ormoc. The approved Manual of Operations remains the legal text; this platform makes that manual operable, measurable and recoverable under Philippine DRRM practice.*
