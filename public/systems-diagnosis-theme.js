// Applies the saved light/dark theme before first paint. Kept out of the page because the site CSP
// is script-src 'self' (inline scripts are blocked). Loaded without defer on purpose.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    if (saved === 'light' || saved === 'dark') {
      root.classList.add(saved);
    } else if (saved === 'system' || !saved) {
      root.classList.add(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    }
  } catch (_) {
    /* Storage may be unavailable; CSS system preference remains the fallback. */
  }
})();
