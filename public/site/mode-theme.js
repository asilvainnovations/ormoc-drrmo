// MODE static pages: apply the saved theme before first paint.
// Same storage key and values as the React app (src/components/theme-provider.tsx): 'light' | 'dark' | 'system'.
// Sets both the class (light/dark) and data-theme, because older page styles key on either.
// Load in <head> without defer. Kept in a file because the site CSP is script-src 'self'.
(function () {
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (_) { /* storage may be unavailable */ }
  var dark = saved === 'dark' ||
    ((saved === 'system' || !saved) && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  // A page marked data-ms-light-only has no dark styles yet, so it always shows light.
  var mode = dark && !root.hasAttribute('data-ms-light-only') ? 'dark' : 'light';
  root.classList.remove('light', 'dark');
  root.classList.add(mode);
  root.setAttribute('data-theme', mode);
})();
