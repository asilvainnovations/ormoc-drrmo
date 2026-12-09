// MODE static pages: header behaviour (theme switch, current page, menu). Load with defer.
// The header and footer markup is static HTML written by scripts/sync_public_shell.py, so pages work without JS.
(function () {
  var root = document.documentElement;

  function apply(mode) {
    root.classList.remove('light', 'dark');
    root.classList.add(mode);
    root.setAttribute('data-theme', mode);
    document.querySelectorAll('[data-ms-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
      b.setAttribute('title', mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }
  apply(root.classList.contains('dark') ? 'dark' : 'light');

  // Light-only pages: the theme switch would do nothing, so it is hidden there.
  if (root.hasAttribute('data-ms-light-only')) {
    document.querySelectorAll('[data-ms-theme]').forEach(function (b) { b.hidden = true; });
  }

  document.querySelectorAll('[data-ms-theme]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.classList.contains('dark') ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch (_) { /* storage may be unavailable */ }
      apply(next);
    });
  });

  // Mark the current page in the header and the menu.
  var here = location.pathname.replace(/\/+$/, '') || '/';
  document.querySelectorAll('.ms-nav a, .ms-menu-panel a').forEach(function (a) {
    if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
  });

  // Close the phone menu on Escape or when a link in it is chosen.
  var menu = document.querySelector('.ms-menu');
  if (menu) {
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  }
})();
