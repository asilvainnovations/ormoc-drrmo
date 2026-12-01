/**
 * GeoRaM Intelligence — EOC geospatial composition layer (ADR-049, Accepted 2 Dec 2026).
 *
 * Reuses City PMTiles + OCHA 85-barangay polygons + hazard/context catalogues.
 * No service-area modelling, no invented capacity, no automated warnings.
 * Planning worksheet applies Sphere 2018 3.5 m²/person as a local what-if only.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Activity, AlertTriangle, Calculator, Layers3, MapPinned, ShieldCheck, Users, Waves,
} from 'lucide-react';
import { db } from '@/lib/db';
import {
  Badge, Button, ButtonLink, Field, Input, Notice, PageHeader, Section, Select, Tabs,
} from '@/components/ui';
import { EOC_TABS } from './labels';
import { CSWD_DISTRICTS } from './cswdDistricts';
import { HAZARD_MAPS } from './map/hazardMaps';
import { CONTEXT_MAPS } from './map/contextMaps';
import { ORMOC, basemapReady, baseStyle, ensureProtocol, plainStyle } from './map/base';
import type { EvacuationCentre } from '@/types';

type GeoMode = 'map' | 'hazard' | 'service' | 'evacuation' | 'zoning';
type Barangay = { psgc: string; name: string; area_km2?: number };
type LayerStatus = 'available' | 'reference' | 'pending';

/** Sphere Handbook 2018 — Shelter and settlement standard (warm climate). Planning reference only. */
const SPHERE_M2_PER_PERSON = 3.5;
const SPHERE_SOURCE =
  'Sphere Handbook 2018, Shelter and settlement standard: minimum 3.5 m² covered living space per person in warm climates (excludes cooking, bathing and sanitation). Not a City of Ormoc occupancy standard.';

const MODES: Array<{ id: GeoMode; label: string; description: string }> = [
  { id: 'map', label: 'Operational map', description: 'Live MapLibre canvas with City basemap, OCHA barangays and selected overlays.' },
  { id: 'hazard', label: 'Hazard exposure', description: 'Review DDRiVE barangay profiles with the City hazard and terrain overlays.' },
  { id: 'service', label: 'Service delivery network', description: 'CSWD district assignments (crosswalk only — not catchments).' },
  { id: 'evacuation', label: 'Evacuation and access', description: 'Registered evacuation-centre inventory, verification gaps and planning worksheet.' },
  { id: 'zoning', label: 'Zoning and terrain', description: 'Zoning, slope and topography overlays and source limitations.' },
];

const layerText = (status: LayerStatus) =>
  status === 'available' ? 'Available in MODE' : status === 'reference' ? 'Visual reference only' : 'Awaiting validated source data';

export function GeoRaMPage() {
  const [mode, setMode] = useState<GeoMode>('map');
  const [district, setDistrict] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [boundaryStatus, setBoundaryStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  const [planArea, setPlanArea] = useState('');
  const [planRate, setPlanRate] = useState(String(SPHERE_M2_PER_PERSON));
  const planPersons = useMemo(() => {
    const a = Number(planArea);
    const r = Number(planRate);
    if (!Number.isFinite(a) || a <= 0 || !Number.isFinite(r) || r <= 0) return null;
    return Math.floor(a / r);
  }, [planArea, planRate]);

  const centres = useLiveQuery(async () => {
    try {
      return await db.table('evacuation_centres').toArray();
    } catch {
      return [] as EvacuationCentre[];
    }
  }, []) ?? [];

  const hazardRows = useLiveQuery(async () => {
    try {
      return await db.table('barangay_hazard_profiles').toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const popRows = useLiveQuery(async () => {
    try {
      return await db.table('barangay_population').toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  const priorityRows = useLiveQuery(async () => {
    try {
      return await db.table('barangay_risk_priorities').toArray();
    } catch {
      return [];
    }
  }, []) ?? [];

  useEffect(() => {
    let cancelled = false;
    fetch('/geo/ormoc-barangays.geojson')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((geojson: { features: Array<{ properties: Barangay }> }) => {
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

  const verifiedLayers = useMemo(
    () => centres.filter((c) => c.verification_status === 'field_verified').length,
    [centres],
  );
  const pendingPoints = centres.length - verifiedLayers;

  const counts = useMemo(() => {
    const highFlood = hazardRows.filter((r: { flood_class?: string }) =>
      /high|very\s*high/i.test(String(r.flood_class ?? '')),
    ).length;
    return {
      highFlood,
      hazardProfiles: hazardRows.length,
      priorityRanked: priorityRows.length,
      populationRecords: popRows.length,
    };
  }, [hazardRows, priorityRows, popRows]);

  const filteredDistricts = useMemo(() => {
    if (district === 'all') return CSWD_DISTRICTS;
    return CSWD_DISTRICTS.filter((d) => d.code === district);
  }, [district]);

  const filteredCentres = useMemo(() => {
    const q = query.trim().toLowerCase();
    return centres.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.barangay_psgc ?? '').toLowerCase().includes(q) ||
        (c.code ?? '').toLowerCase().includes(q)
      );
    });
  }, [centres, query]);

  const description = MODES.find((m) => m.id === mode)?.description ?? '';

  return (
    <div className="space-y-6">
      <Tabs items={EOC_TABS} />
      <PageHeader
        title="GeoRaM Intelligence"
        subtitle="Geospatial and Rapid Mapping intelligence for Ormoc City DRRM and EOC coordination. Composition layer only — validated local data, source and gaps shown."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          icon={MapPinned}
          label="Barangay boundaries"
          value={boundaryStatus === 'loaded' ? String(barangays.length) : boundaryStatus === 'loading' ? 'Loading' : 'Unavailable'}
          detail="OCHA COD-AB · PSGC keyed"
        />
        <Metric
          icon={Layers3}
          label="Hazard/context layers"
          value={String(HAZARD_MAPS.length + CONTEXT_MAPS.length)}
          detail="Georeferenced map-sheet overlays"
        />
        <Metric icon={Users} label="CSWD districts" value="6" detail="Assignment crosswalk only" />
        <Metric
          icon={ShieldCheck}
          label="Field-verified centres"
          value={String(verifiedLayers)}
          detail={`${pendingPoints} centres still need field validation`}
        />
      </div>

      <Section title="Select an intelligence view">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              aria-pressed={mode === item.id}
              className={
                'rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ' +
                (mode === item.id ? 'border-action bg-sky-soft' : 'border-line bg-surface hover:bg-sky-soft/60')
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
        <Section title="Operational map (live)">
          <GeoRaMMapCanvas />
          <p className="mt-3 text-sm text-muted">
            Basemap: City PMTiles. Boundaries: OCHA COD-AB (valid_on 2025-02-13), PSGC keyed. Hazard sheets are
            georeferenced image overlays (ADR-028) — not site-specific assessments. For capture and official layer
            management use the Geo-COP map.
          </p>
          <div className="mt-3">
            <ButtonLink to="/eoc/map" variant="secondary" tip="Open the full Geo-COP map for capture and official layer management">
              Open Geo-COP map
            </ButtonLink>
          </div>
        </Section>
      )}

      {mode === 'hazard' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(20rem,1fr)]">
          <Section title="Hazard and exposure picture">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric icon={Waves} label="High/very high flood" value={String(counts.highFlood)} detail="Loaded DDRiVE records only" />
              <Metric icon={AlertTriangle} label="Hazard profiles" value={String(counts.hazardProfiles)} detail="Barangays with a hazard row" />
              <Metric icon={Activity} label="Priority ranked" value={String(counts.priorityRanked)} detail="Barangays with a priority rank" />
            </div>
            <p className="mt-3 text-sm text-muted">
              Population records: {counts.populationRecords} barangays. These are data-coverage indicators, not live
              forecasts or evacuation triggers. Missing values remain unassessed. Controlled seed of validated
              flood-prone counts (base year + source tagged) is the only permitted path for new numbers.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink to="/eoc/map" variant="secondary" tip="Open the Geo-COP map with hazard overlays">
                Open Geo-COP map
              </ButtonLink>
              <ButtonLink to="/eoc/risk" variant="secondary" tip="Open the City risk profile">
                City risk profile
              </ButtonLink>
            </div>
          </Section>
          <Section title="Hazard map sheets (catalogue)">
            <ul className="max-h-[28rem] space-y-2 overflow-y-auto text-sm">
              {HAZARD_MAPS.map((h) => (
                <li key={h.code} className="rounded-lg border border-line p-2">
                  <p className="font-medium">{h.title}</p>
                  <p className="text-xs text-muted">
                    {h.source} · issued {h.issued} · fit ±{h.accuracy_m} m
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}

      {mode === 'service' && (
        <Section title="CSWD service delivery districts (assignment only)">
          <Notice tone="info" title="Not a catchment model">
            District membership is an administrative assignment from the City DRRMO / CSWD district cluster register.
            This view does not generate service areas, coverage scores, travel times or accessibility metrics
            (ADR-049 exclusion).
          </Notice>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <Field label="Filter district" tip="Show one CSWD district or all six">
              {(id) => (
                <Select id={id} value={district} onChange={(e) => setDistrict(e.target.value)}>
                  <option value="all">All six districts</option>
                  {CSWD_DISTRICTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.code}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredDistricts.map((d) => (
              <div key={d.code} className="rounded-xl border border-line p-3">
                <p className="font-semibold">{d.code}</p>
                <p className="text-sm">
                  {d.coordinator} · {d.coordinatorTitle}
                </p>
                <p className="text-xs text-muted">Assistant: {d.assistant}</p>
                <p className="mt-2 text-xs text-muted">{d.barangays.length} barangays</p>
                <ul className="mt-1 max-h-40 overflow-y-auto text-xs">
                  {d.barangays.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}

      {mode === 'evacuation' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,1fr)]">
          <Section title="Evacuation-centre inventory">
            <Field label="Search centres" tip="Filter the inventory by name, code or barangay PSGC">
              {(id) => (
                <Input
                  id={id}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Name, code or PSGC"
                />
              )}
            </Field>
            <div className="mt-3 max-h-[32rem] space-y-2 overflow-y-auto">
              {filteredCentres.length === 0 && (
                <p className="text-sm text-muted">No centres match. Inventory may still be loading from Dexie.</p>
              )}
              {filteredCentres.map((centre) => (
                <CentreCard
                  key={centre.id}
                  centre={centre}
                  selected={selected === centre.id}
                  onSelect={() => setSelected(centre.id)}
                  onUseArea={() => {
                    if (centre.covered_area_m2 != null) setPlanArea(String(centre.covered_area_m2));
                  }}
                />
              ))}
            </div>
          </Section>

          <div className="space-y-4">
            <Section title="Official capacity rule">
              <Notice tone="warn" title="Unknown stays unknown">
                Official capacity is shown only when verified fields support it. Otherwise the system displays
                “Unknown – Verification Required”. Verification status is not a safety or structural certificate
                (ADR-049 §11).
              </Notice>
            </Section>

            <Section title="Planning worksheet (local only)">
              <Notice tone="info" title="Not verified capacity">
                What-if estimate using the Sphere Handbook 2018 reference parameter. Does not write to the
                inventory, does not feed the EOC board or SitRep, and is not a City of Ormoc occupancy standard.
              </Notice>
              <div className="mt-3 grid gap-3">
                <Field label="Covered floor area (m²)" tip="Usable covered floor area for the what-if estimate">
                  {(id) => (
                    <Input
                      id={id}
                      type="number"
                      min={0}
                      step="0.1"
                      value={planArea}
                      onChange={(e) => setPlanArea(e.target.value)}
                      placeholder="e.g. 240"
                    />
                  )}
                </Field>
                <Field label="Reference rate (m² per person)" tip="Defaults to Sphere 3.5 m²; adjust only for planning scenarios">
                  {(id) => (
                    <Input
                      id={id}
                      type="number"
                      min={0.5}
                      step="0.1"
                      value={planRate}
                      onChange={(e) => setPlanRate(e.target.value)}
                    />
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
                  tip="Clear the planning worksheet and restore the Sphere default rate"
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

      {mode === 'zoning' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Context and zoning overlays">
            <ul className="space-y-2 text-sm">
              {CONTEXT_MAPS.map((c) => (
                <li key={c.code} className="rounded-lg border border-line p-2">
                  <p className="font-medium">{c.title}</p>
                  <p className="text-xs text-muted">
                    {c.source} · issued {c.issued}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Supplied reference images">
            <p className="text-sm text-muted">
              Elevation and settlement cartographic products supplied for visual reference only. They are not
              editable GIS layers and are not used for spatial calculation or exposure estimates (ADR-049).
            </p>
          </Section>
        </div>
      )}

      <Section title="Geospatial data quality and operating boundary">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <LayerStatusRow
            title="Ormoc 85 barangay polygons"
            source="OCHA COD-AB, valid 13 February 2025; PSGC keyed"
            status={boundaryStatus === 'loaded' ? 'available' : 'pending'}
            note="Operational geometry for barangay joins."
          />
          <LayerStatusRow
            title="Hazard/context overlays"
            source="City CPDO-GIS / MGB / PHIVOLCS sheets"
            status="available"
            note="Map-sheet overlays, not site-specific assessments."
          />
          <LayerStatusRow
            title="CSWD district assignments"
            source="City DRRMO / CSWD district cluster register"
            status="available"
            note="Assignment only — not catchments or travel-time surfaces."
          />
          <LayerStatusRow
            title="Evacuation-centre inventory"
            source="City register in MODE (Dexie)"
            status="available"
            note="field_verified ≠ structural safety or occupancy approval."
          />
        </div>
      </Section>

      <Notice tone="warn" title="Decision-support only">
        GeoRaM does not issue hazard warnings, evacuation orders, shelter clearance or site-suitability
        certification. Check source, date, scale, validation and relevant City/agency authority before operational
        decisions. The planning worksheet is a local what-if tool only.
      </Notice>
    </div>
  );
}

function GeoRaMMapCanvas() {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [showBarangays, setShowBarangays] = useState(true);
  const [showFlood, setShowFlood] = useState(false);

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
                paint: { 'fill-color': '#0ea5e9', 'fill-opacity': 0.12 },
              });
              map.addLayer({
                id: 'ormoc-barangays-line',
                type: 'line',
                source: 'ormoc-barangays',
                paint: { 'line-color': '#0369a1', 'line-width': 1.2 },
              });
            }
          }
        } catch {
          /* boundary optional for canvas */
        }

        const flood = HAZARD_MAPS.find((h) => h.code === 'flood');
        if (flood) {
          map.addSource('georam-flood', {
            type: 'image',
            url: flood.file,
            coordinates: flood.corners,
          });
          map.addLayer({
            id: 'georam-flood',
            type: 'raster',
            source: 'georam-flood',
            paint: { 'raster-opacity': 0.55 },
            layout: { visibility: 'none' },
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
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const vis = (id: string, on: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    vis('ormoc-barangays-fill', showBarangays);
    vis('ormoc-barangays-line', showBarangays);
    vis('georam-flood', showFlood);
  }, [ready, showBarangays, showFlood]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showBarangays} onChange={(e) => setShowBarangays(e.target.checked)} />
          OCHA barangay boundaries
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showFlood} onChange={(e) => setShowFlood(e.target.checked)} />
          Flood susceptibility sheet (ADR-028)
        </label>
      </div>
      {problem && (
        <p className="text-xs text-muted">
          Basemap note: {problem}. Boundaries and overlays still render when available.
        </p>
      )}
      <div ref={box} className="h-[min(70vh,28rem)] w-full overflow-hidden rounded-xl border border-line" />
    </div>
  );
}

function CentreCard({
  centre,
  selected,
  onSelect,
  onUseArea,
}: {
  centre: EvacuationCentre;
  selected: boolean;
  onSelect: () => void;
  onUseArea: () => void;
}) {
  const official =
    centre.capacity_persons != null && centre.capacity_persons > 0
      ? `${centre.capacity_persons} persons`
      : 'Unknown – Verification Required';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={
        'w-full rounded-xl border p-3 text-left transition ' +
        (selected ? 'border-action bg-sky-soft' : 'border-line bg-surface hover:bg-sky-soft/50')
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{centre.name}</p>
          <p className="text-xs text-muted">
            {centre.code ?? 'No code'} · {centre.kind}
            {centre.barangay_psgc ? ` · PSGC ${centre.barangay_psgc}` : ''}
          </p>
        </div>
        <Badge tone={centre.verification_status === 'field_verified' ? 'ok' : 'warn'}>
          {centre.verification_status === 'field_verified' ? 'Field verified' : centre.verification_status}
        </Badge>
      </div>
      <p className="mt-2 text-sm">
        Official capacity: <span className="font-medium">{official}</span>
      </p>
      {centre.covered_area_m2 != null && (
        <p className="text-xs text-muted">
          Covered area recorded: {centre.covered_area_m2} m²{' '}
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
  status: LayerStatus;
  note: string;
}) {
  const badgeTone = status === 'available' ? 'ok' : status === 'reference' ? 'info' : 'warn';
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{title}</p>
        <Badge tone={badgeTone}>{layerText(status)}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted">{source}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}
