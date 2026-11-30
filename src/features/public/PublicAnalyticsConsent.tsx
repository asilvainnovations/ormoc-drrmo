import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SITE } from '@/lib/site';

const CONSENT_KEY = 'mode.analytics.consent';
type Consent = 'unknown' | 'accepted' | 'declined';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __modeGtmLoaded?: boolean;
  }
}
function readConsent(): Consent {
  try { const value=localStorage.getItem(CONSENT_KEY); return value==='accepted'||value==='declined'?value:'unknown'; }
  catch { return 'unknown'; }
}
function saveConsent(value: Exclude<Consent,'unknown'>) {
  try { localStorage.setItem(CONSENT_KEY,value); } catch { /* session-only */ }
}
function loadGtm() {
  if (!SITE.analytics.enabled || window.__modeGtmLoaded || !/^GTM-[A-Z0-9]+$/.test(SITE.analytics.gtmId)) return;
  window.dataLayer=window.dataLayer??[];
  window.gtag=window.gtag??function(...args:unknown[]){(window.dataLayer=window.dataLayer??[]).push(args);};
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',functionality_storage:'granted',security_storage:'granted'});
  window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
  const script=document.createElement('script'); script.id='mode-gtm-loader'; script.async=true;
  script.src='https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(SITE.analytics.gtmId);
  document.head.appendChild(script); window.__modeGtmLoaded=true;
}
export function PublicAnalyticsConsent() {
  const location=useLocation();
  const [consent,setConsent]=useState<Consent>(readConsent);
  const [show,setShow]=useState(()=>SITE.analytics.enabled&&readConsent()==='unknown');
  useEffect(()=>{
    const open=()=>setShow(true);
    window.addEventListener('mode:analytics-preferences',open);
    return()=>window.removeEventListener('mode:analytics-preferences',open);
  },[]);
  useEffect(()=>{
    if(!SITE.analytics.enabled||consent!=='accepted')return;
    loadGtm();
    window.dataLayer=window.dataLayer??[];
    window.dataLayer.push({event:'mode_public_page_view',page_path:location.pathname,page_title:document.title,
      ga_measurement_id:SITE.analytics.measurementId,ga_stream_id:SITE.analytics.streamId,ga_stream_url:SITE.analytics.streamUrl});
  },[consent,location.pathname]);
  const choose=(next:Exclude<Consent,'unknown'>)=>{
    saveConsent(next);setConsent(next);setShow(false);
    if(next==='declined'&&window.gtag)window.gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  };
  if(!SITE.analytics.enabled||!show)return null;
  return <aside role="region" aria-label="Optional analytics choices" className="fixed inset-x-3 bottom-3 z-[80] mx-auto max-w-3xl rounded-sheet border border-line bg-surface p-4 shadow-sheet sm:inset-x-5 sm:bottom-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl"><p className="font-semibold">Optional website analytics</p>
        <p className="mt-1 text-sm leading-5 text-muted">With your permission, MODE may send public-page visit information to Google through the configured Tag Manager container. Analytics is not used in the signed-in workspace. You can decline or change this choice later. <Link to="/policies/cookies" className="font-semibold text-action underline">Read the cookie notice</Link>.</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button type="button" onClick={()=>choose('declined')} className="min-h-tap rounded-control border border-line px-3 text-sm font-semibold">Decline</button>
        <button type="button" onClick={()=>choose('accepted')} className="min-h-tap rounded-control bg-action px-3 text-sm font-bold text-on-action">Allow analytics</button>
      </div>
    </div>
  </aside>;
}
