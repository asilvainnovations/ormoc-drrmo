/**
 * GeoRaM Intelligence — EOC operational geospatial board (ADR-049 Accepted).
 *
 * Integrates: City Geo-COP basemap, OCHA barangays, hazard sheets, official
 * CDRRMO evacuation-centre register (CITY_LIST), CSWD district SDN crosswalk,
 * and DDRiVE / flood-exposure risk intelligence already in MODE.
 *
 * Official City-list centres are shown as City register — not as "unverified".
 * Capacity / WASH field survey remains open where numbers are missing.
 * No service-area modelling, no invented capacity, no automated warnings.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Activity, AlertTriangle, Building2, Calculator, Layers3, ShieldCheck, Users, Waves,
} from 'lucide-react';
import { db } from '@/lib/db';
import {
  Badge, Button, ButtonLink, Field, Input, Notice, PageHeader, Section, Select, Tabs,
} from '@/components/ui';
import { EOC_TABS } from './labels';
import { CSWD_DISTRICTS, getCSWDDistrict } from './cswdDistricts';
import { HAZARD_MAPS } from './map/hazardMaps';
import { CONTEXT_MAPS } from './map/contextMaps';
import { ORMOC, basemapReady, baseStyle, ensureProtocol, plainStyle } from './map/base';
import { CITY_LIST, CITY_LIST_SOURCE } from '@/data/evacuationSites';
import type { EvacuationCentre } from '@/types';

type GeoMode = 'map' | 'sdn' | 'hazard' | 'evacuation' | 'risk';
type BgyProps = { psgc: string; name: string; area_km2?: number };

const SPHERE_M2_PER_PERSON = 3.5;
const SPHERE_SOURCE =
  'Sphere Handbook 2018 reference only (3.5 m² covered living space per person, warm climate). Not a City of Ormoc occupancy standard. Does not write official capacity.';

const MODES: Array<{ id: GeoMode; label: string; description: string }> = [
  { id: 'map', label: 'Operational map', description: 'City basemap, barangay boundaries, hazard sheet and official evacuation centres.' },
  { id: 'sdn', label: 'Service delivery network', description: 'CSWD districts with assigned barangays and City-list evacuation centres in each district.' },
  { id: 'hazard', label: 'Hazard intelligence', description: 'Flood exposure and hazard-sheet coverage already in MODE.' },
  { id: 'evacuation', label: 'Evacuation centres', description: 'Official CDRRMO City list with inventory enrichment and planning worksheet.' },
  { id: 'risk', label: 'Risk intelligence', description: 'Links into DDRiVE city/barangay risk surfaces and the full Hazard Maps tool.' },
];

interface UnifiedCentre {
  code: string;
  name: string;
  psgc: string;
  lat: number | null;
  lng: number | null;
  source: 'city_list' | 'inventory' | 'both';
  barangayName: string | null;
  districtCode: string | null;
  capacity_persons: number | null;
  covered_area_m2: number | null;
  inventory: EvacuationCentre | null;
  flags: string[];
}

export function GeoRaMPage() {
  const [mode, setMode] = useState<GeoMode>('map');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [barangays, setBarangays] = useState<BgyProps[]>([]);
  const [boundaryStatus, setBoundaryStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  const [planArea, setPlanArea] = useState('');
  const [planRate, setPlanRate] = useState(String(SPHERE_M2_PER_PERSON));
  const planPersons = useMemo(() => {
    const a = Number(planArea);
    const r = Number(planRate);
    if (!Number.isFinite(a) || a <= 0 || !Number.isFinite(r) || r <= 0) return null;
    return Math.floor(a / r);
  }, [planArea, planRate]);

  const inventory = useLiveQuery(async () => {
    try {
      return (await db.evacuation_centers.toArray()).filter((c) => c.verification_status !== 'superseded');
    } catch {
      return [] as EvacuationCentre[];
    }
  }, []) ?? [];

  const floodRows = useLiveQuery(async () => {
    try {
      return await db.ddrive_flood.toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const hazardRows = useLiveQuery(async () => {
    try {
      return await db.ddrive_hazards.toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const priorityRows = useLiveQuery(async () => {
    try {
      return await db.ddrive_priority.toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const cityScores = useLiveQuery(async () => {
    try {
      return await db.ddrive_city_scores.toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  useEffect(() => {
    let cancelled = false;
    fetch('/geo/ormoc-barangays.geojson')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((geojson: { features: Array<{ properties: BgyProps }> }) => {
        if (cancelled) return;
        setBarangays(geojson.features.map((f) => f.properties));
        setBoundaryStatus('loaded');
      })
      .catch(() => {
        if (!cancelled) setBoundaryStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const nameByPsgc = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of barangays) {
      if (b.psgc && b.name) m.set(b.psgc, b.name);
    }
    return m;
  }, [barangays]);

  const centres: UnifiedCentre[] = useMemo(() => {
    const byCode = new Map<string, UnifiedCentre>();

    for (const city of CITY_LIST) {
      const bgyName = nameByPsgc.get(city.psgc) ?? null;
      const district = bgyName ? getCSWDDistrict(bgyName) : null;
      // Fallback: match district from known list barangay names in CITY_LIST notes is weak; try PSGC name map only.
      byCode.set(city.code, {
        code: city.code,
        name: city.name,
        psgc: city.psgc,
        lat: city.lat,
        lng: city.lng,
        source: 'city_list',
        barangayName: bgyName,
        districtCode: district?.code ?? null,
        capacity_persons: null,
        covered_area_m2: null,
        inventory: null,
        flags: [...city.flags],
      });
    }

    for (const row of inventory) {
      const code = row.code ?? row.id;
      const bgyName = row.barangay_psgc ? nameByPsgc.get(row.barangay_psgc) ?? null : null;
      const district = bgyName ? getCSWDDistrict(bgyName) : null;
      const existing = row.code ? byCode.get(row.code) : undefined;
      if (existing) {
        existing.source = 'both';
        existing.inventory = row;
        existing.capacity_persons = row.capacity_persons;
        existing.covered_area_m2 = row.covered_area_m2;
        if (row.lat != null) existing.lat = row.lat;
        if (row.lng != null) existing.lng = row.lng;
        if (!existing.districtCode && district) existing.districtCode = district.code;
        if (!existing.barangayName && bgyName) existing.barangayName = bgyName;
      } else {
        byCode.set(code, {
          code,
          name: row.name,
          psgc: row.barangay_psgc ?? '',
          lat: row.lat,
          lng: row.lng,
          source: 'inventory',
          barangayName: bgyName,
          districtCode: district?.code ?? null,
          capacity_persons: row.capacity_persons,
          covered_area_m2: row.covered_area_m2,
          inventory: row,
          flags: [],
        });
      }
    }

    // Second pass: if district still null, try matching CITY_LIST psgc against district barangay names via aliases already in getCSWDDistrict
    for (const c of byCode.values()) {
      if (c.districtCode) continue;
      if (c.barangayName) {
        const d = getCSWDDistrict(c.barangayName);
        if (d) c.districtCode = d.code;
      }
    }

    return Array.from(byCode.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [inventory, nameByPsgc]);

  // Manual district joins for known City-list sites when boundary name is missing
  const centresWithDistrict = useMemo(() => {
    const psgcDistrictHints: Record<string, string> = {
      // Danhug list card / Macabug boundary note → District 4
      '0803738107': 'District 4',
      '0803738067': 'District 2', // Margen
      '0803738018': 'District 2', // Curva
      '0803738049': 'District 1', // Dolores
    };
    return centres.map((c) => {
      if (c.districtCode) return c;
      const hint = psgcDistrictHints[c.psgc];
      return hint ? { ...c, districtCode: hint } : c;
    });
  }, [centres]);

  const highFloodCount = useMemo(() => {
    let n = 0;
    for (const r of floodRows) {
      const cls = String((r as { flood_class?: string; susceptibility?: string }).flood_class
        ?? (r as { susceptibility?: string }).susceptibility
        ?? '').toLowerCase();
      if (cls.includes('high')) n += 1;
    }
    return n;
  }, [floodRows]);

  const capacitySurveyPending = centresWithDistrict.filter((c) => c.capacity_persons == null).length;

  const filteredDistricts = useMemo(() => {
    if (districtFilter === 'all') return [...CSWD_DISTRICTS];
    return CSWD_DISTRICTS.filter((d) => d.code === districtFilter);
  }, [districtFilter]);

  const filteredCentres = useMemo(() => {
    const q = query.trim().toLowerCase();
    return centresWithDistrict.filter((c) => {
      if (districtFilter !== 'all' && c.districtCode !== districtFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q)
        || c.code.toLowerCase().includes(q)
        || (c.barangayName ?? '').toLowerCase().includes(q)
        || c.psgc.includes(q)
      );
    });
  }, [centresWithDistrict, query, districtFilter]);

  const description = MODES.find((m) => m.id === mode)?.description ?? '';

  return (
    <div className="space-y-6">
      <Tabs items={EOC_TABS} />
      <PageHeader
        title="GeoRaM Intelligence"
        subtitle="Operational geospatial board: City map, CSWD service districts, official evacuation centres, hazard and risk intelligence already in MODE."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Building2} label="City-list centres" value={String(CITY_LIST.length)} detail={CITY_LIST_SOURCE} />
        <Metric icon={Users} label="CSWD districts" value="6" detail={`${CSWD_DISTRICTS.reduce((n, d) => n + d.barangays.length, 0)} barangay assignments`} />
        <Metric icon={Waves} label="Flood profiles loaded" value={String(floodRows.length || highFloodCount)} detail="DDRiVE flood rows in device store" />
        <Metric icon={AlertTriangle} label="Capacity survey open" value={String(capacitySurveyPending)} detail="City-list sites without surveyed capacity figures" />
      </div>

      <Notice tone="info" title="Official City register">
        The {CITY_LIST.length} centres on the CDRRMO list “Ormoc City Evacuation Center” (received 19 Nov 2026) are
        official City register sites. They do not require a separate “field verification” badge to appear here.
        Open survey items are capacity, usable floor area and WASH counts — not the existence of the centre.
      </Notice>

      <Section title="Intelligence view">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              aria-pressed={mode === item.id}
              className={
                'rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus '
                + (mode === item.id ? 'border-action bg-sky-soft' : 'border-line bg-surface hover:bg-sky-soft/60')
              }
            >
              <span className="block font-semibold">{item.label}</span>
              <span className="mt-1 block text-xs text-muted">{item.description}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">{description}</p>
      </Section>

      {mode === 'map' && (
        <Section title="Operational map">
          <GeoRaMMapCanvas centres={centresWithDistrict} />
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink to="/eoc/map" variant="secondary" tip="Open the full Geo-COP map for capture and official layers">
              Geo-COP map
            </ButtonLink>
            <ButtonLink to="/eoc/hazard-maps" variant="secondary" tip="Open the interactive Hazard Maps tool with identify and sheet controls">
              Hazard Maps tool
            </ButtonLink>
            <ButtonLink to="/eoc/risk" variant="secondary" tip="Open DDRiVE city and barangay risk intelligence">
              Risk intelligence
            </ButtonLink>
          </div>
        </Section>
      )}

      {mode === 'sdn' && (
        <Section title="CSWD service delivery network (district coordination)">
          <Notice tone="info" title="Assignment crosswalk — not a catchment model">
            District membership comes from the City DRRMO / CSWD district cluster register. Evacuation centres are
            placed in the district of their barangay. This is not a travel-time or coverage surface (ADR-049).
          </Notice>
          <div className="mt-3">
            <Field label="Filter district" tip="Show one district or all six">
              {(id) => (
                <Select id={id} value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)}>
                  <option value="all">All six districts</option>
                  {CSWD_DISTRICTS.map((d) => (
                    <option key={d.code} value={d.code}>{d.code}</option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {filteredDistricts.map((d) => {
              const districtCentres = centresWithDistrict.filter((c) => c.districtCode === d.code);
              return (
                <div key={d.code} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-lg font-semibold">{d.code}</p>
                      <p className="text-sm">{d.coordinator}</p>
                      <p className="text-xs text-muted">{d.coordinatorTitle}</p>
                      <p className="text-xs text-muted">Assistant: {d.assistant}</p>
                    </div>
                    <Badge tone="info">{d.barangays.length} barangays</Badge>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Evacuation centres in this district</p>
                    {districtCentres.length === 0 ? (
                      <p className="mt-1 text-sm text-muted">No City-list centre currently mapped to this district.</p>
                    ) : (
                      <ul className="mt-1 space-y-1 text-sm">
                        {districtCentres.map((c) => (
                          <li key={c.code} className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-medium">{c.name}</span>
                            <span className="text-xs text-muted">{c.code}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-muted">Barangays ({d.barangays.length})</summary>
                    <ul className="mt-1 max-h-40 overflow-y-auto text-xs columns-2 gap-4">
                      {d.barangays.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </details>
                  <p className="mt-3 text-xs text-muted">
                    SDN services (food / NFI storage, health, communications) are coordinated under this district camp
                    structure. Facility inventories beyond evacuation centres appear when loaded in Resources / Geo-COP.
                  </p>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {mode === 'hazard' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,1fr)]">
          <Section title="Hazard intelligence already in MODE">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric icon={Waves} label="DDRiVE flood rows" value={String(floodRows.length)} detail="Barangay flood profiles in Dexie" />
              <Metric icon={AlertTriangle} label="DDRiVE hazard rows" value={String(hazardRows.length)} detail="Multi-hazard tags" />
              <Metric icon={Activity} label="Priority rows" value={String(priorityRows.length)} detail="Risk priority rankings" />
            </div>
            <p className="mt-3 text-sm text-muted">
              Use the Hazard Maps tool for sheet overlays, identify-at-point and opacity control. GeoRaM summarises
              what is already loaded; it does not invent susceptibility classes.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink to="/eoc/hazard-maps" variant="secondary" tip="Open interactive hazard map sheets">
                Open Hazard Maps
              </ButtonLink>
              <ButtonLink to="/eoc/risk" variant="secondary" tip="Open barangay and city risk profiles">
                Open Risk page
              </ButtonLink>
            </div>
          </Section>
          <Section title="Hazard map-sheet catalogue">
            <ul className="max-h-[28rem] space-y-2 overflow-y-auto text-sm">
              {HAZARD_MAPS.map((h) => (
                <li key={h.code} className="rounded-lg border border-line p-2">
                  <p className="font-medium">{h.title}</p>
                  <p className="text-xs text-muted">{h.source} · {h.issued} · ±{h.accuracy_m} m</p>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}

      {mode === 'evacuation' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,1fr)]">
          <Section title="Official evacuation centres">
            <div className="flex flex-wrap gap-3">
              <Field label="Search" tip="Filter by name, code, barangay or PSGC">
                {(id) => (
                  <Input id={id} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, code, barangay…" />
                )}
              </Field>
              <Field label="District" tip="Filter by CSWD district">
                {(id) => (
                  <Select id={id} value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)}>
                    <option value="all">All districts</option>
                    {CSWD_DISTRICTS.map((d) => (
                      <option key={d.code} value={d.code}>{d.code}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <div className="mt-3 max-h-[36rem] space-y-2 overflow-y-auto">
              {filteredCentres.length === 0 && (
                <p className="text-sm text-muted">No centres match the current filter.</p>
              )}
              {filteredCentres.map((c) => (
                <CentreCard
                  key={c.code}
                  centre={c}
                  selected={selected === c.code}
                  onSelect={() => setSelected(c.code)}
                  onUseArea={() => {
                    if (c.covered_area_m2 != null) setPlanArea(String(c.covered_area_m2));
                  }}
                />
              ))}
            </div>
          </Section>

          <div className="space-y-4">
            <Section title="What is already official">
              <Notice tone="ok" title="City register">
                Sites on the CDRRMO list are official. Points may still need barangay/building confirmation (see flags).
                Capacity and WASH counts stay blank until surveyed — blank is not zero.
              </Notice>
            </Section>
            <Section title="Planning worksheet (local only)">
              <Notice tone="info" title="Not verified capacity">
                What-if only. Never writes to the inventory or SitRep.
              </Notice>
              <div className="mt-3 grid gap-3">
                <Field label="Covered floor area (m²)" tip="Usable covered floor area for the estimate">
                  {(id) => (
                    <Input id={id} type="number" min={0} step="0.1" value={planArea} onChange={(e) => setPlanArea(e.target.value)} placeholder="e.g. 240" />
                  )}
                </Field>
                <Field label="Reference rate (m² per person)" tip="Defaults to Sphere 3.5 m²">
                  {(id) => (
                    <Input id={id} type="number" min={0.5} step="0.1" value={planRate} onChange={(e) => setPlanRate(e.target.value)} />
                  )}
                </Field>
                <div className="rounded-lg border border-line bg-sunken p-3">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Calculator className="h-4 w-4" /> Planning estimate
                  </p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">
                    {planPersons == null ? '—' : `${planPersons} persons`}
                  </p>
                  <p className="mt-2 text-xs text-muted">{SPHERE_SOURCE}</p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  tip="Clear the worksheet and restore the Sphere default rate"
                  onClick={() => {
                    setPlanArea('');
                    setPlanRate(String(SPHERE_M2_PER_PERSON));
                  }}
                >
                  Reset worksheet
                </Button>
              </div>
            </Section>
          </div>
        </div>
      )}

      {mode === 'risk' && (
        <Section title="Risk intelligence">
          <div className="grid gap-3 sm:grid-cols-3">
            <Metric icon={Activity} label="City hazard scores" value={String(cityScores.length)} detail="ddrive_city_scores rows" />
            <Metric icon={ShieldCheck} label="Priority barangays" value={String(priorityRows.length)} detail="ddrive_priority rows" />
            <Metric icon={Layers3} label="Context sheets" value={String(CONTEXT_MAPS.length)} detail="Zoning / terrain references" />
          </div>
          <p className="mt-3 text-sm text-muted">
            Full risk classification, barangay profiles and the risk matrix live on the Risk page. Hazard sheet
            identify and theme tools live on Hazard Maps. GeoRaM is the operational composition board that points
            the OpCen to those surfaces and to the SDN / centre picture.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink to="/eoc/risk" tip="Open DDRiVE risk intelligence">Open Risk intelligence</ButtonLink>
            <ButtonLink to="/eoc/hazard-maps" variant="secondary" tip="Open Hazard Maps">Open Hazard Maps</ButtonLink>
            <ButtonLink to="/eoc/map" variant="secondary" tip="Open Geo-COP">Open Geo-COP</ButtonLink>
            <ButtonLink to="/eoc/resources" variant="secondary" tip="Open resource requests and logistics">Resources</ButtonLink>
          </div>
        </Section>
      )}

      <Section title="Data quality">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <LayerStatusRow title="OCHA 85 barangay polygons" source="COD-AB, valid 13 Feb 2025" status={boundaryStatus === 'loaded' ? 'available' : 'pending'} note="Operational geometry." />
          <LayerStatusRow title="City evacuation register" source={CITY_LIST_SOURCE} status="available" note={`${CITY_LIST.length} official sites; capacity survey may still be open.`} />
          <LayerStatusRow title="CSWD district SDN" source="City DRRMO / CSWD district cluster register" status="available" note="Assignment only — not catchments." />
          <LayerStatusRow title="Hazard / context sheets" source="CPDO-GIS / MGB / PHIVOLCS" status="available" note="Map-sheet overlays, not site certificates." />
        </div>
      </Section>

      <Notice tone="warn" title="Decision-support only">
        GeoRaM does not issue hazard warnings, evacuation orders or site-suitability certification. Confirm source,
        date, scale and the relevant City authority before operational decisions.
      </Notice>
    </div>
  );
}

function GeoRaMMapCanvas({ centres }: { centres: UnifiedCentre[] }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [showBarangays, setShowBarangays] = useState(true);
  const [showFlood, setShowFlood] = useState(true);
  const [showCentres, setShowCentres] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let map: maplibregl.Map | null = null;

    (async () => {
      ensureProtocol();
      const baseErr = await basemapReady();
      if (cancelled || !box.current) return;
      const style = baseErr ? plainStyle() : baseStyle();
      if (baseErr) setProblem(baseErr);

      map = new maplibregl.Map({
        container: box.current,
        style,
        center: ORMOC,
        zoom: 11.2,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      mapRef.current = map;

      map.on('load', async () => {
        if (cancelled || !map) return;
        try {
          const res = await fetch('/geo/ormoc-barangays.geojson');
          if (res.ok) {
            const geojson = await res.json();
            if (!map.getSource('ormoc-barangays')) {
              map.addSource('ormoc-barangays', { type: 'geojson', data: geojson });
              map.addLayer({
                id: 'ormoc-barangays-fill',
                type: 'fill',
                source: 'ormoc-barangays',
                paint: { 'fill-color': '#0ea5e9', 'fill-opacity': 0.1 },
              });
              map.addLayer({
                id: 'ormoc-barangays-line',
                type: 'line',
                source: 'ormoc-barangays',
                paint: { 'line-color': '#0369a1', 'line-width': 1 },
              });
            }
          }
        } catch { /* optional */ }

        const flood = HAZARD_MAPS.find((h) => h.code === 'flood');
        if (flood && !map.getSource('georam-flood')) {
          map.addSource('georam-flood', { type: 'image', url: flood.file, coordinates: flood.corners });
          map.addLayer({
            id: 'georam-flood',
            type: 'raster',
            source: 'georam-flood',
            paint: { 'raster-opacity': 0.5 },
          });
        }

        const features = centres
          .filter((c) => c.lat != null && c.lng != null)
          .map((c) => ({
            type: 'Feature' as const,
            properties: { code: c.code, name: c.name, district: c.districtCode ?? '' },
            geometry: { type: 'Point' as const, coordinates: [c.lng as number, c.lat as number] },
          }));
        if (!map.getSource('georam-centres')) {
          map.addSource('georam-centres', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features },
          });
          map.addLayer({
            id: 'georam-centres-circle',
            type: 'circle',
            source: 'georam-centres',
            paint: {
              'circle-radius': 8,
              'circle-color': '#b45309',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#fff',
            },
          });
          map.addLayer({
            id: 'georam-centres-label',
            type: 'symbol',
            source: 'georam-centres',
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 11,
              'text-offset': [0, 1.2],
              'text-anchor': 'top',
            },
            paint: { 'text-color': '#1c1917', 'text-halo-color': '#fff', 'text-halo-width': 1 },
          });
        }
        setReady(true);
      });
    })();

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, []); // centres injected after load via separate effect

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const src = map.getSource('georam-centres') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      const features = centres
        .filter((c) => c.lat != null && c.lng != null)
        .map((c) => ({
          type: 'Feature' as const,
          properties: { code: c.code, name: c.name, district: c.districtCode ?? '' },
          geometry: { type: 'Point' as const, coordinates: [c.lng as number, c.lat as number] },
        }));
      src.setData({ type: 'FeatureCollection', features });
    }
  }, [centres, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const vis = (id: string, on: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    vis('ormoc-barangays-fill', showBarangays);
    vis('ormoc-barangays-line', showBarangays);
    vis('georam-flood', showFlood);
    vis('georam-centres-circle', showCentres);
    vis('georam-centres-label', showCentres);
  }, [ready, showBarangays, showFlood, showCentres]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showBarangays} onChange={(e) => setShowBarangays(e.target.checked)} />
          Barangay boundaries
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showFlood} onChange={(e) => setShowFlood(e.target.checked)} />
          Flood susceptibility sheet
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showCentres} onChange={(e) => setShowCentres(e.target.checked)} />
          City-list evacuation centres
        </label>
      </div>
      {problem && <p className="text-xs text-muted">Basemap note: {problem}</p>}
      <div ref={box} className="h-[min(70vh,32rem)] w-full overflow-hidden rounded-xl border border-line" />
    </div>
  );
}

function CentreCard({
  centre,
  selected,
  onSelect,
  onUseArea,
}: {
  centre: UnifiedCentre;
  selected: boolean;
  onSelect: () => void;
  onUseArea: () => void;
}) {
  const capacity =
    centre.capacity_persons != null && centre.capacity_persons > 0
      ? `${centre.capacity_persons} persons`
      : 'Capacity not yet surveyed';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={
        'w-full rounded-xl border p-3 text-left transition '
        + (selected ? 'border-action bg-sky-soft' : 'border-line bg-surface hover:bg-sky-soft/50')
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{centre.name}</p>
          <p className="text-xs text-muted">
            {centre.code}
            {centre.barangayName ? ` · ${centre.barangayName}` : centre.psgc ? ` · PSGC ${centre.psgc}` : ''}
            {centre.districtCode ? ` · ${centre.districtCode}` : ''}
          </p>
        </div>
        <Badge tone={centre.source === 'city_list' || centre.source === 'both' ? 'ok' : 'info'}>
          {centre.source === 'city_list' || centre.source === 'both' ? 'City register' : 'Inventory'}
        </Badge>
      </div>
      <p className="mt-2 text-sm">
        Official capacity: <span className="font-medium">{capacity}</span>
      </p>
      {centre.covered_area_m2 != null && (
        <p className="text-xs text-muted">
          Covered area: {centre.covered_area_m2} m²{' '}
          <button
            type="button"
            className="underline"
            onClick={(e) => {
              e.stopPropagation();
              onUseArea();
            }}
          >
            use in worksheet
          </button>
        </p>
      )}
      {centre.flags.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted">
          {centre.flags.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
    </button>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof MapPinned;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center gap-2 text-muted">
        <Icon className="h-4 w-4" />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{detail}</p>
    </div>
  );
}

function LayerStatusRow({
  title,
  source,
  status,
  note,
}: {
  title: string;
  source: string;
  status: 'available' | 'reference' | 'pending';
  note: string;
}) {
  const badgeTone = status === 'available' ? 'ok' : status === 'reference' ? 'info' : 'warn';
  const label = status === 'available' ? 'Available' : status === 'reference' ? 'Reference only' : 'Pending';
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{title}</p>
        <Badge tone={badgeTone}>{label}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted">{source}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}
