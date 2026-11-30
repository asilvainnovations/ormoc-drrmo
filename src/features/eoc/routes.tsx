import { Navigate, Route, Routes } from 'react-router-dom';
import { BoardPage } from './BoardPage';
import { LogbookPage } from './LogbookPage';
import { SitrepEditor, SitrepsPage } from './SitrepsPage';
import { RequestsPage } from './RequestsPage';
import { ResourcesPage } from './ResourcesPage';
import { BarangaysPage } from './BarangaysPage';
import { AaHomePage } from './aa/AaHomePage';
import { PdraNewPage, PdraViewPage } from './aa/PdraPage';
import { DeclarationPage } from './aa/DeclarationPage';
import { FundsPage } from './aa/FundsPage';
import { RosterPage } from './RosterPage';
import { RiskPage } from './RiskPage';
import { CoordinationPage } from './CoordinationPage';
import { PlanPage, ScenariosPage } from './ScenariosPage';
import HazardMapPage from './map/HazardMapPage';
import { GeoRaMPage } from './GeoRaMPage';
import { lazy, Suspense } from 'react';
import { Loading } from '@/components/ui';

// The map library is large; it loads only when the Map tab opens.
const MapPage = lazy(() => import('./MapPage'));

export default function EocRoutes() {
  return (
    <Routes>
      <Route index element={<BoardPage />} />
      <Route path="log" element={<LogbookPage />} />
      {/* 1.32.0: team coordination on the current activation. /eoc/monitoring is the DDRiVE-M name. */}
      <Route path="coordination" element={<CoordinationPage />} />
      <Route path="monitoring" element={<Navigate to="/eoc/coordination" replace />} />
      <Route path="sitreps" element={<SitrepsPage />} />
      <Route path="sitreps/:id" element={<SitrepEditor />} />
      <Route path="requests" element={<RequestsPage />} />
      <Route path="resources" element={<ResourcesPage />} />
      <Route path="barangays" element={<BarangaysPage />} />
      {/* 1.25.0: the cluster view lives on the Barangays screen; old links still work. */}
      <Route path="liaison" element={<Navigate to="/eoc/barangays" replace />} />
      <Route path="risk" element={<RiskPage />} />
      {/* 1.33.0: Figure 1.7, modules by contingency scenario, and each plan's CP template. */}
      <Route path="plans" element={<ScenariosPage />} />
      <Route path="plans/:code" element={<PlanPage />} />
      <Route path="roster" element={<RosterPage />} />
      <Route path="map" element={<Suspense fallback={<Loading />}><MapPage /></Suspense>} />
      <Route path="hazard-maps" element={<HazardMapPage />} />
      <Route path="georam" element={<GeoRaMPage />} />
      <Route path="aa" element={<AaHomePage />} />
      <Route path="aa/pdra/new" element={<PdraNewPage />} />
      <Route path="aa/pdra/:id" element={<PdraViewPage />} />
      <Route path="aa/d/:id" element={<DeclarationPage />} />
      <Route path="aa/funds" element={<FundsPage />} />
    </Routes>
  );
}
