// The site CSP (vercel.json) is script-src 'self'; font-src 'self'; style-src 'self' 'unsafe-inline'.
// Static pages in public/ must not carry inline scripts, inline event handlers or resources from other sites,
// or they load but do nothing on the live site. Every .html file in public/ is checked, so a new upload is
// caught here. Pages that are part of the public site also carry the shared MODE shell, kept identical by
// scripts/sync_public_shell.py.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const PUBLIC = join(ROOT, 'public');

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return htmlFiles(full);
    return name.endsWith('.html') ? [full] : [];
  });
}

// Keep in step with PAGES in scripts/sync_public_shell.py.
const SHELL_PAGES = ['mode-overview.html', 'mode-user-guide.html', 'systems-diagnosis.html',
  'systems-diagnosis-archetypes.html', 'validation.html', '404.html'];

const PAGES = htmlFiles(PUBLIC).map((f) => relative(PUBLIC, f).replace(/\\/g, '/')).sort();

const read = (page: string) => readFileSync(join(PUBLIC, page), 'utf8').replace(/srcdoc="[^"]*"/g, ''); // embedded documents are checked on their own
const partial = (name: string) => readFileSync(join(ROOT, 'scripts', 'public-shell', `${name}.html`), 'utf8').replace(/^\n+|\n+$/g, '');

describe('static pages work under the site CSP', () => {
  it('finds the public pages', () => {
    expect(PAGES).toEqual(expect.arrayContaining(SHELL_PAGES));
  });

  for (const page of PAGES) {
    const html = read(page);
    it(`${page} has no inline executable script`, () => {
      const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter((m) => !/application\/ld\+json/.test(m[1]!));
      expect(inline).toEqual([]);
    });
    it(`${page} has no inline event handler attributes`, () => {
      expect(html.match(/\son[a-z]+\s*=\s*["']/g) ?? []).toEqual([]);
    });
    it(`${page} loads scripts, styles and fonts only from this site`, () => {
      const external = [
        ...[...html.matchAll(/<script[^>]*\bsrc=["'](https?:)?\/\/[^"']+/g)].map((m) => m[0]),
        ...[...html.matchAll(/<link[^>]*\brel=["'](?:stylesheet|preconnect|preload|modulepreload)["'][^>]*>/g)]
          .map((m) => m[0]).filter((tag) => /href=["'](https?:)?\/\//.test(tag)),
        ...[...html.matchAll(/@import\s+url\(["']?(https?:)?\/\/[^)]+\)/g)].map((m) => m[0]),
      ];
      expect(external).toEqual([]);
    });
  }
});

describe('public pages share the MODE shell', () => {
  const header = partial('header');
  const footer = partial('footer');
  for (const page of SHELL_PAGES) {
    const html = read(page);
    it(`${page} carries the current header and footer`, () => {
      expect(html).toContain(`<!-- mode:shell-header -->\n${header}\n<!-- /mode:shell-header -->`);
      expect(html).toContain(`<!-- mode:shell-footer -->\n${footer}\n<!-- /mode:shell-footer -->`);
    });
    it(`${page} loads the theme first and the shared style and behaviour`, () => {
      const head = html.slice(0, html.toLowerCase().indexOf('</head>'));
      expect(head).toContain('<script src="/site/mode-theme.js"></script>');
      expect(head).toContain('<link rel="stylesheet" href="/site/mode-site.css">');
      expect(head).toContain('<script src="/site/mode-site.js" defer></script>');
      expect(head.indexOf('/site/mode-theme.js')).toBeLessThan(head.indexOf('/site/mode-site.css'));
    });
  }
  it('every page the header links to exists', () => {
    const local = [...header.matchAll(/href="(\/[^"#]*\.html)"/g)].map((m) => m[1]!.slice(1));
    for (const page of new Set(local)) expect(PAGES).toContain(page);
  });
});
