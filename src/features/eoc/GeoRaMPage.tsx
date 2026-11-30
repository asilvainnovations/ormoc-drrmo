import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Activity, AlertTriangle, Building2, Layers3, MapPinned, ShieldCheck, Users, Waves } from 'lucide-react';
import { db } from '@/lib/db';
import { Badge, Notice, PageHeader, Section, Select, Tabs } from '@/components/ui';
import { EOC_TABS } from './labels';
import { CSWD_DISTRICTS, getCSWDDistrict } from './cswdDistricts';
import { HAZARD_MAPS } from './map/hazardMaps';
import { CONTEXT_MAPS } from './map/contextMaps';
import type { EvacuationCentre } from '@/types';

type GeoMode = 'hazard' | 'service' | 'evacuation' | 'zoning';
type Barangay = { psgc: string; name: string; area_km2: number };
type LayerStatus = 'available' | 'reference' | 'pending';

const MODES: Array<{ id: GeoMode; label: string; description: string }> = [
  { id: 'hazard', label: 'Hazard exposure', description: 'Review DDRiVE barangay profiles with the City hazard and terrain overlays.' },
  { id: 'service', label: 'Service delivery network', description: 'Review the separate CSWD service districts and barangay reporting coverage.' },
  { id: 'evacuation', label: 'Evacuation and access', description: 'Inspect the registered evacuation-centre inventory and its verification gaps.' },
  { id: 'zoning', label: 'Zoning and terrain', description: 'Open zoning, slope and topography overlays and their source limitations.' },
];

const layerText = (status: LayerStatus) =>
  status === 'available' ? 'Available in MODE' : status === 'reference' ? 'Visual reference only' : 'Awaiting validated source data';

export function GeoRaMPage() {
  const [mode, setMode] = useState<GeoMode>('hazard');
  const [district, setDistrict] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [boundaryStatus, setBoundaryStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    fetch('/geo/ormoc-barangays.geojson')
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
      .then((geojson: { features: Array<{ properties: Barangay }> }) => {
        if (cancelled) return;
        setBarangays(geojson.features.map((feature) => feature.properties));
        setBoundaryStatus('loaded');
      })
      .catch(() => { if (!cancelled) setBoundaryStatus('error'); });
    return () => { cancelled = true; };
  }, []);

  const records = useLiveQuery(async () => {
    const [flood, hazards, priorities, exposure, points, layers, centres, reports] = await Promise.all([
      db.ddrive_flood.toArray(),
      db.ddrive_hazards.toArray(),
      db.ddrive_priority.toArray(),
      db.ddrive_exposure.toArray(),
      db.geo_reference_points.toArray(),
      db.geo_layers.toArray(),
      db.evacuation_centers.toArray(),
      db.barangay_reports.toArray(),
    ]);
    return { flood, hazards, priorities, exposure, points, layers, centres: centres as EvacuationCentre[], reports };
  }, []);

  const districtRows = useMemo(() => CSWD_DISTRICTS.map((item) => ({
    ...item,
    boundaryMatches: barangays.filter((barangay) => getCSWDDistrict(barangay.name)?.code === item.code).length,
  })), [barangays]);

  const filteredBarangays = useMemo(() => barangays
    .filter((item) => !query || item.name.toLocaleLowerCase('en').includes(query.toLocaleLowerCase('en')))
    .filter((item) => district === 'all' || getCSWDDistrict(item.name)?.code === district)
    .sort((a, b) => a.name.localeCompare(b.name)), [barangays, query, district]);

  const counts = useMemo(() => {
    const flood = new Map((records?.flood ?? []).map((row) => [row.psgc, row.susceptibility_class]));
    const hazards = new Map((records?.hazards ?? []).map((row) => [row.psgc, row]));
    const priorities = new Map((records?.priorities ?? []).map((row) => [row.psgc, row.priority_rank]));
    const exposure = new Map((records?.exposure ?? []).map((row) => [row.psgc, row]));
    return {
      highFlood: barangays.filter((item) => ['High', 'Very high', 'Very High'].includes(String(flood.get(item.psgc) ?? ''))).length,
      hazardProfiles: barangays.filter((item) => hazards.has(item.psgc)).length,
      priorityRanked: barangays.filter((item) => priorities.has(item.psgc)).length,
      populationRecords: barangays.filter((item) => exposure.has(item.psgc)).length,
    };
  }, [records, barangays]);

  const activePoints = records?.points.filter((point) => point.verification_status !== 'superseded') ?? [];
  const pendingPoints = activePoints.filter((point) => point.verification_status !== 'field_verified').length;
  const verifiedLayers = records?.layers.filter((layer) => layer.status === 'current' && (layer.validation_status === 'official' || layer.validation_status === 'field_verified')).length ?? 0;
  const centres = records?.centres.filter((centre) => centre.verification_status !== 'superseded') ?? [];
  const fieldCheckedCentres = centres.filter((centre) => centre.verification_status === 'field_verified').length;
  const pendingCentres = centres.filter((centre) => centre.verification_status === 'pending_field_validation').length;
  const selectedBarangay = barangays.find((item) => item.psgc === selected);
  const selectedReports = records?.reports.filter((report) => report.barangay_psgc === selected) ?? [];
  const selectedCentres = centres.filter((centre) => centre.barangay_psgc === selected);
  const description = MODES.find((item) => item.id === mode)!.description;

  return (
    <div className="mx-auto w-full max-w-[120rem] space-y-4 px-4 pb-28 pt-4 lg:px-6 lg:pb-12">
      <PageHeader title="GeoRaM Intelligence" subtitle="Geospatial and Rapid Mapping intelligence for Ormoc City DRRM and EOC coordination." />
      <Tabs items={EOC_TABS} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={MapPinned} label="Barangay boundaries" value={boundaryStatus === 'loaded' ? String(barangays.length) : boundaryStatus === 'loading' ? 'Loading' : 'Unavailable'} detail="OCHA COD-AB · PSGC keyed" />
        <Metric icon={Layers3} label="Hazard/context layers" value={String(HAZARD_MAPS.length + CONTEXT_MAPS.length)} detail="Georeferenced map-sheet overlays" />
        <Metric icon={Users} label="CSWD districts" value="6" detail="Separate from CDRRMO clusters" />
        <Metric icon={ShieldCheck} label="Verified GIS layers" value={String(verifiedLayers)} detail={pendingPoints + ' points still need field validation'} />
      </div>

      <Section title="Select an intelligence view">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {MODES.map((item) => (
            <button key={item.id} type="button" onClick={() => setMode(item.id)} aria-pressed={mode === item.id}
              className={'rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ' + (mode === item.id ? 'border-action bg-sky-soft' : 'border-line bg-surface hover:bg-sky-soft/60')}>
              <span className="block font-semibold">{item.label}</span>
              <span className="mt-1 block text-xs text-muted">{item.description}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">{description}</p>
      </Section>

      {mode === 'hazard' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(20rem,1fr)]">
          <Section title="Hazard and exposure picture">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric icon={Waves} label="High/very high flood" value={String(counts.highFlood)} detail="Loaded DDRiVE records only" />
              <Metric icon={AlertTriangle} label="Hazard profiles" value={String(counts.hazardProfiles)} detail="Barangays with a hazard row" />
              <Metric icon={Activity} label="Priority ranked" value={String(counts.priorityRanked)} detail="Barangays with a priority rank" />
            </div>
            <p className="mt-3 text-sm text-muted">Population records: {counts.populationRecords} barangays. These are data-coverage indicators, not live forecasts or evacuation triggers. Missing values remain unassessed.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link className="text-sm font-semibold text-action underline" to="/eoc/hazard-maps">Open hazard overlays →</Link>
              <Link className="text-sm font-semibold text-action underline" to="/eoc/risk">Open City Risk Picture →</Link>
            </div>
          </Section>
          <Section title="Overlay catalogue">
            {[...HAZARD_MAPS, ...CONTEXT_MAPS].map((layer) => (
              <div key={layer.code} className="border-b border-line py-2 last:border-0">
                <p className="font-medium">{layer.title}</p>
                <p className="text-xs text-muted">{layer.source}</p>
                <p className="text-xs text-muted">{layer.custodian} · {layer.scale} · fit about {layer.accuracy_m} m</p>
              </div>
            ))}
            <p className="mt-3 text-xs text-muted">The map sheets are georeferenced image overlays, not original hazard polygons or site-specific assessments.</p>
          </Section>
        </div>
      )}

      {mode === 'service' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(20rem,1fr)]">
          <Section title="CSWD service-delivery network">
            <p className="text-sm text-muted">The six CSWD administrative districts are attached to the barangay masterlist separately from CDRRMO operational/hazard-response clusters. The two systems must not be merged.</p>
            <Select value={district} onChange={(event) => setDistrict(event.target.value)} aria-label="Filter CSWD district">
              <option value="all">All six districts</option>
              {CSWD_DISTRICTS.map((item) => <option key={item.code} value={item.code}>{item.code}</option>)}
            </Select>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {districtRows.filter((item) => district === 'all' || item.code === district).map((item) => (
                <div key={item.code} className="rounded-lg border border-line p-3">
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-muted">{item.barangays.length} assigned barangays · {item.coordinatorTitle}</p>
                  <p className="mt-1 text-xs text-muted">Boundary matches: {boundaryStatus === 'loaded' ? item.boundaryMatches + '/' + item.barangays.length : 'not available'}</p>
                  <p className="mt-2 text-xs text-muted">{item.coordinator} / {item.assistant}</p>
                </div>
              ))}
            </div>
          </Section>
          <Section title="Barangay coverage register">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a barangay…" aria-label="Find a barangay" className="min-h-11 w-full rounded-control border border-line bg-paper px-3 text-sm" />
            <div className="mt-3 max-h-[32rem] space-y-1 overflow-y-auto">
              {filteredBarangays.map((item) => {
                const serviceDistrict = getCSWDDistrict(item.name);
                const reportCount = (records?.reports ?? []).filter((report) => report.barangay_psgc === item.psgc).length;
                return <button key={item.psgc} type="button" onClick={() => setSelected(item.psgc)}
                  className={'w-full rounded-lg border p-2 text-left ' + (selected === item.psgc ? 'border-action bg-sky-soft' : 'border-line hover:bg-sky-soft/50')}>
                  <span className="flex items-center justify-between gap-2"><span className="font-medium">{item.name}</span><Badge tone="info">{serviceDistrict?.code ?? 'Unmatched'}</Badge></span>
                  <span className="block text-xs text-muted">PSGC {item.psgc} · {reportCount} reports in local EOC records</span>
                </button>;
              })}
            </div>
            {selectedBarangay && (
              <div className="mt-3 rounded-xl border border-line p-3">
                <p className="font-semibold">{selectedBarangay.name}</p>
                <p className="text-xs text-muted">Area {selectedBarangay.area_km2} km² · PSGC {selectedBarangay.psgc}</p>
                <p className="mt-1 text-sm text-muted">{selectedCentres.length} centre record(s) registered against this barangay.</p>
                {selectedReports.length > 0 && <p className="mt-1 text-sm">{selectedReports.length} locally available EOC report(s) in the current device copy.</p>}
                <Link to={'/eoc/barangays?b=' + selectedBarangay.psgc} className="mt-2 inline-flex text-sm font-semibold text-action underline">Open barangay operations record →</Link>
              </div>
            )}
          </Section>
        </div>
      )}

      {mode === 'evacuation' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="City evacuation-centre inventory">
            <p className="text-sm text-muted">The inventory includes reported capacity, WASH, accessibility and hazard-screening fields. “Field-verified” means the inventory details were checked; it is not a structural-safety or hazard-clearance certificate.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Metric icon={Building2} label="Current records" value={String(centres.length)} detail="Not superseded" />
              <Metric icon={ShieldCheck} label="Field-checked" value={String(fieldCheckedCentres)} detail="Not a safety certificate" />
              <Metric icon={AlertTriangle} label="Pending field check" value={String(pendingCentres)} detail="Not cleared for reliance" />
            </div>
            <div className="mt-3 max-h-[30rem] space-y-2 overflow-y-auto">
              {centres.map((centre) => (
                <div key={centre.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{centre.name}</p>
                    <Badge tone={centre.verification_status === 'field_verified' ? 'ok' : centre.verification_status === 'training' ? 'info' : 'warn'}>{centre.verification_status.replaceAll('_', ' ')}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">{centre.code ?? 'No centre code'} · {centre.barangay_psgc ?? 'Barangay not assigned'}</p>
                  <p className="mt-1 text-sm text-muted">Capacity {centre.capacity_persons ?? 'Not recorded'} · Water {centre.water_l_day ?? 'Not recorded'} L/day · Accessible {centre.accessible === null ? 'Not recorded' : centre.accessible ? 'Yes' : 'No'}</p>
                  <p className="mt-1 text-xs text-muted">Toilets (M/F/accessible): {centre.toilets_male ?? '—'} / {centre.toilets_female ?? '—'} / {centre.toilets_accessible ?? '—'}</p>
                  {centre.hazard_screening && <p className="mt-1 text-xs text-muted">Hazard screening: {centre.hazard_screening}</p>}
                  {centre.note && <p className="mt-1 text-xs text-muted">{centre.note}</p>}
                  {centre.verification_status !== 'field_verified' && <p className="mt-1 text-xs font-semibold text-warning">Field validation required before operational reliance.</p>}
                </div>
              ))}
              {centres.length === 0 && <p className="text-sm text-muted">No centre inventory is loaded on this device yet.</p>}
            </div>
            <Link className="mt-3 inline-flex text-sm font-semibold text-action underline" to="/eoc/map">Open Geo-COP map →</Link>
          </Section>
          <Section title="Candidate areas and access gaps">
            <p className="text-sm text-muted">Candidate open areas are not designated evacuation centres. They must be assessed by the CDRRMO, CPDO, City Engineer and CSWDO, with CDRRMC endorsement as prescribed by the source register.</p>
            <p className="mt-2 text-sm text-muted">Road travel-time catchments and route reliability are not yet computed. MODE currently shows nearest reference points by straight-line distance only.</p>
            <p className="mt-2 text-sm text-muted">Before a site decision, validate usable area, land control, structure, hazard context, access/egress, WASH, accessibility and safe capacity.</p>
          </Section>
        </div>
      )}

      {mode === 'zoning' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Section title="Zoning and terrain references">
            <p className="text-sm text-muted">The EOC Map includes georeferenced zoning (poblacion only), slope and topography references. They are not cadastral or survey-grade layers; confirm current zoning with CPDO.</p>
            {CONTEXT_MAPS.map((item) => (
              <div key={item.code} className="border-b border-line py-2 last:border-0">
                <p className="font-medium">{item.title}</p><p className="text-xs text-muted">{item.source}</p><p className="text-xs text-muted">{item.note}</p>
              </div>
            ))}
            <Link className="mt-3 inline-flex text-sm font-semibold text-action underline" to="/eoc/map">Open context overlays on Geo-COP →</Link>
          </Section>
          <Section title="Supplied QGIS map images">
            <p className="text-sm text-muted">The two uploaded maps show Ormoc’s elevation bands, settlements, roads/trails and City boundary. They are static visual references; no editable layer data or defensible independent georeferencing fit was supplied, so no spatial calculation is derived from the images.</p>
          </Section>
        </div>
      )}

      <Section title="Geospatial data quality and operating boundary">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <LayerStatusRow title="Ormoc 85 barangay polygons" source="OCHA COD-AB, valid 13 February 2025; PSGC keyed" status={boundaryStatus === 'loaded' ? 'available' : 'pending'} note="Operational geometry for barangay joins." />
          <LayerStatusRow title="Hazard/context overlays" source="City CPDO-GIS / MGB / PHIVOLCS sheets" status="available" note="Map-sheet overlays, not site-specific assessments." />
          <LayerStatusRow title="CSWD district assignments" source="City DRRMO / CSWD district cluster register" status="available" note="Separate from CDRRMO operational clusters." />
          <LayerStatusRow title="Road and facility network" source="Requires validated City/agency vector data" status="pending" note="No road isochrone or travel-time result is generated yet." />
        </div>
        <Notice tone="warn" title="Decision-support only">GeoRaM does not issue hazard warnings, evacuation orders, shelter clearance or site-suitability certification. Check source, date, scale, validation and relevant City/agency authority before operational decisions.</Notice>
      </Section>
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail }: { icon: typeof MapPinned; label: string; value: string; detail: string }) {
  return <div className="rounded-xl border border-line bg-surface p-3"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><Icon className="h-4 w-4" aria-hidden />{label}</div><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{detail}</p></div>;
}

function LayerStatusRow({ title, source, status, note }: { title: string; source: string; status: LayerStatus; note: string }) {
  const badgeTone = status === 'available' ? 'ok' : status === 'reference' ? 'info' : 'warn';
  return <div className="rounded-lg border border-line p-3"><div className="flex items-center justify-between gap-2"><p className="font-medium">{title}</p><Badge tone={badgeTone}>{layerText(status)}</Badge></div><p className="mt-1 text-xs text-muted">{source}</p><p className="mt-1 text-xs text-muted">{note}</p></div>;
}
