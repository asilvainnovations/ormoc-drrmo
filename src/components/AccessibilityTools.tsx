// Accessibility preferences (1.10.0): text size, contrast, a plainer font and reduced motion. Stored on this
// device only (key below; listed in the Cookies and Device Storage policy). Styles: styles/public-accessibility.css.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Accessibility, Bell, Contrast, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useLang, STRINGS, type Lang } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { tip } from '@/components/Tooltip';

type Preferences = { textScale: number; highContrast: boolean; dyslexiaFont: boolean; reducedMotion: boolean };
const DEFAULTS: Preferences = { textScale: 100, highContrast: false, dyslexiaFont: false, reducedMotion: false };
export const A11Y_KEY = 'mode-accessibility-preferences';
const MIN = 90, MAX = 130, STEP = 5;

function read(): Preferences {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(A11Y_KEY) ?? '{}') }; } catch { return DEFAULTS; }
}

export function AccessibilityTools() {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<Preferences>(read);
  const [lang, setLang] = useLang();
  const { status } = useAuth();
  useEffect(() => {
    const r = document.documentElement;
    r.style.setProperty('--a11y-scale', String(prefs.textScale / 100));
    r.dataset.highContrast = String(prefs.highContrast);
    r.dataset.dyslexiaFont = String(prefs.dyslexiaFont);
    r.dataset.reduceMotion = String(prefs.reducedMotion);
    try { localStorage.setItem(A11Y_KEY, JSON.stringify(prefs)); } catch { /* storage blocked: preferences last for this visit */ }
  }, [prefs]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const update = (v: Partial<Preferences>) => setPrefs((p) => ({ ...p, ...v }));
  const check = 'flex min-h-tap items-center gap-3';

  return (
    <>
      <button type="button" aria-expanded={open} aria-controls="a11y-panel" onClick={() => setOpen((v) => !v)}
        {...tip('Change text size, contrast, font and animation on this device')}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-3 z-50 inline-flex min-h-tap min-w-tap items-center justify-center rounded-full border border-line bg-surface p-3 font-semibold text-ink shadow-raised print:hidden lg:bottom-5 lg:left-64">
        <Accessibility aria-hidden className="h-5 w-5" /><span className="sr-only">Accessibility settings</span>
      </button>
      {open && (
        <section id="a11y-panel" role="dialog" aria-modal="false" aria-labelledby="a11y-title"
          className="fixed bottom-[calc(9rem+env(safe-area-inset-bottom))] left-3 right-auto z-50 w-[calc(100vw-1.5rem)] max-w-sm rounded-sheet border border-line bg-surface p-4 shadow-raised sm:left-4 lg:bottom-20 lg:left-64">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="a11y-title" className="text-lg font-bold">Accessibility</h2>
            <button type="button" onClick={() => setOpen(false)} {...tip('Close this panel')} aria-label="Close accessibility settings" className="a11y-control"><X aria-hidden /></button>
          </div>
          <div className="space-y-3 text-sm">
            <div>
              <p className="mb-2 font-semibold" aria-live="polite">Text size: {prefs.textScale}%</p>
              <div className="flex gap-2">
                <button type="button" className="a11y-control" aria-label="Smaller text" disabled={prefs.textScale <= MIN}
                  {...tip(prefs.textScale <= MIN ? 'Text is already at the smallest size' : 'Make text smaller')}
                  onClick={() => update({ textScale: Math.max(MIN, prefs.textScale - STEP) })}><Minus aria-hidden /></button>
                <button type="button" className="a11y-control" aria-label="Larger text" disabled={prefs.textScale >= MAX}
                  {...tip(prefs.textScale >= MAX ? 'Text is already at the largest size' : 'Make text larger')}
                  onClick={() => update({ textScale: Math.min(MAX, prefs.textScale + STEP) })}><Plus aria-hidden /></button>
              </div>
            </div>
            <label className={check} {...tip('Strengthen the contrast of text and lines')}>
              <input type="checkbox" checked={prefs.highContrast} onChange={(e) => update({ highContrast: e.target.checked })} /><Contrast aria-hidden className="h-4 w-4" /> Higher contrast
            </label>
            <label className={check} {...tip('Use a plainer font with wider spacing')}>
              <input type="checkbox" checked={prefs.dyslexiaFont} onChange={(e) => update({ dyslexiaFont: e.target.checked })} /> Plainer font
            </label>
            <label className={check} {...tip('Turn off movement and transitions')}>
              <input type="checkbox" checked={prefs.reducedMotion} onChange={(e) => update({ reducedMotion: e.target.checked })} /> Reduce motion
            </label>
            <div className="border-t border-line pt-3">
              <label htmlFor="a11y-language" className="mb-1 block font-semibold">Language</label>
              <select id="a11y-language" value={lang} onChange={(event) => setLang(event.target.value as Lang)}
                className="min-h-tap w-full rounded-control border border-line bg-paper px-3 text-sm">
                <option value="en">{STRINGS.en['lang.en']}</option>
                <option value="fil">{STRINGS.en['lang.fil']}</option>
                <option value="ceb">{STRINGS.en['lang.ceb']}</option>
              </select>
              <p className="mt-1 text-xs text-muted">Changes navigation and selected dashboard text. The Manual, legal references and tooltips remain in English.</p>
            </div>
            {status === 'active' && <Link to="/settings/notifications" onClick={() => setOpen(false)}
              className="inline-flex min-h-tap items-center gap-2 rounded-control border border-line px-3 font-semibold hover:bg-sky-soft/60">
              <Bell aria-hidden className="h-4 w-4" /> Notification preferences
            </Link>}
            <button type="button" onClick={() => setPrefs(DEFAULTS)} {...tip('Go back to the standard settings')}
              className="inline-flex min-h-tap items-center gap-2 rounded-control border border-line px-3 font-semibold"><RotateCcw aria-hidden className="h-4 w-4" /> Reset</button>
            <p className="text-xs text-muted">Saved on this device only. These settings change how MODE looks; they do not replace a screen reader or other assistive technology.</p>
          </div>
        </section>
      )}
    </>
  );
}
