# MODE API reference

MODE is a browser-based PWA with no custom application server or edge-function layer. The browser uses Supabase Auth, PostgREST, Postgres RPC, Storage and Realtime directly. PostgreSQL migrations, RLS, triggers, guards, RPCs and views are the business-rule source of truth.

## Read model
Screens read from Dexie/IndexedDB, typically through `useLiveQuery`. Bootstrap and sync maintain the device copy. A screen should not wait for a network request on every render.

## Ordinary writes
Use `save()` or `saveMany()` from `src/lib/store.ts`. The local row and outbox item are written in one Dexie transaction. The sync worker sends eligible work FIFO for the current account, then reconciles success, conflict or refusal. Refused and conflicted items stay visible for resolution; refused uploads are held rather than silently discarded.

## Authority actions
Use `callOnline()` or the feature's approved online RPC wrapper for actions that carry authority. EOC level changes, approvals, declaration steps, disbursements and role grants require a live connection and must never be queued.

## Supabase surfaces
| Surface | Usage |
|---|---|
| Auth | Sign-in, recovery and session lifecycle; a user without a role reads no City data |
| PostgREST | RLS-governed tables and views |
| Postgres RPC | Approved server-side actions and rule execution |
| Storage | Private evidence and vault objects; short-lived signed URLs |
| Realtime | Selected record changes nudge local refresh |

## Integrity and privacy
Editable records use a UUID, integer version and server-maintained timestamps. Stale writes return the platform's conflict state; do not substitute serializable-retry SQLSTATEs. Server-stamped actor, time and snapshot columns are omitted from client payloads. New records are inserts; edits are updates, not upserts through BEFORE INSERT triggers.

RLS and SQL guards enforce roles and immutable/append-only records. UI checks are supplementary only. Do not add person names for evacuees, patients or informants to operational records; use aggregate counts. Blank counts remain null.

## Storage
Keep blobs until upload success. Use signed URLs for private access. Never expose service-role keys, database passwords or provider secrets through `VITE_` variables or browser code.

## Tests
Run applicable suites and report actual outcomes: `npm run typecheck`, `npm test`, `npm run build`, `npm run test:db`, `npm run test:it`, `npm run test:e2e`. A deployed static page is not evidence that the SQL or application suites passed.
