# GeoRaM 1.1 — APPLY STEPS (ADR-049 Accepted)

Source commit baseline: main @ 789a3f6 (package 1.36.1).

## Files in this package
- docs/adr/049-georam-intelligence-sdn.md  (Status → Accepted + acceptance decisions)
- src/features/eoc/GeoRaMPage.tsx         (live MapLibre canvas, planning worksheet, modes)

## Apply (prefer git)
1. Merge/copy the two files onto main (git preferred; do not use GitHub web upload).
2. No migration. No seed part in this package (flood-prone controlled seed is a follow-on when validated rows are ready with base year + source tags).
3. npm run typecheck && npm run build (or npm run check).
4. Smoke: open /eoc/georam → Operational map loads; toggle OCHA boundaries and flood sheet; Evacuation mode shows “Unknown – Verification Required” when capacity is null; planning worksheet computes floor(area / rate) locally only.

## Explicit non-goals retained
- No service-area / catchment / travel-time modelling
- No write-back from planning worksheet to capacity_persons
- No AI risk ratings or automated evacuation recommendations

## Planning parameter
Sphere Handbook 2018: 3.5 m² covered living space per person (warm climate). Labelled non-authoritative; not a City of Ormoc standard.
