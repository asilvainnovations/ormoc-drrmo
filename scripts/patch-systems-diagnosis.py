#!/usr/bin/env python3
# Patch public/systems-diagnosis.html (MODE Platform, asilvainnovations/ormoc-drrmo).
#
# Applies three changes, idempotently:
#   1. Links /styles/tokens.css and /styles/public-accessibility.css in <head>.
#      (src/styles/index.css is Tailwind v3 SOURCE with @tailwind/@apply directives and
#       cannot be linked by a browser; the SPA consumes it at build time. The static page
#       already carries equivalent inline tokens, which win the cascade because the
#       inline <style> block follows these links.)
#   2. Adds "Access the Report" navigation wired to the PDF report:
#        - accent button in workspace nav-actions (beside Export Action Matrix CSV)
#        - footer site-nav link (after User Guide)
#   3. Moves the "How to Read These Diagrams: Six Core Building Blocks" <details> primer
#      from before the IAT Scorecards to immediately before the workbench tabs
#      (01 Systems Archetypes & CLDs / 02 Meadows Leverage Points / 03 BOT / 04 CResT).
#
# Usage (repo root):  python tools/patch-systems-diagnosis.py
from pathlib import Path
import sys

p = Path("public/systems-diagnosis.html")
if not p.exists():
    sys.exit("Run from the repo root (public/systems-diagnosis.html not found).")
html = p.read_text(encoding="utf-8")
changed = []

# --- 1. Stylesheet links -----------------------------------------------------
if "styles/tokens.css" not in html:
    anchor = '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"/>'
    assert anchor in html, "apple-touch-icon anchor not found"
    html = html.replace(anchor, anchor + "\n"
        '<link rel="stylesheet" href="/styles/tokens.css"/>\n'
        '<link rel="stylesheet" href="/styles/public-accessibility.css"/>', 1)
    changed.append("linked tokens.css + public-accessibility.css")

# --- 2. "Access the Report" navigation ---------------------------------------
PDF = "/situational-analysis-systems-diagnosis-report.pdf"
if "Access the Report" not in html:
    export_open = '<button class="btn btn-secondary" data-on-click="exportActionPlanCsv" type="button">'
    assert export_open in html, "exportActionPlanCsv button not found"
    i = html.find(export_open)
    j = html.find("</button>", i) + len("</button>")
    btn = ('\n<a class="btn btn-accent" href="' + PDF + '" target="_blank" rel="noopener noreferrer" '
           'style="text-decoration:none;">\n'
           '<i aria-hidden="true" data-lucide="file-text"></i>\n'
           "<span>Access the Report</span>\n</a>")
    html = html[:j] + btn + html[j:]
    f = '<a href="/mode-user-guide.html">User Guide</a>'
    assert f in html, "footer User Guide link not found"
    html = html.replace(f, f + '\n<a href="' + PDF + '">Access the Report</a>', 1)
    changed.append("added Access the Report to workspace nav-actions and footer nav")

# --- 3. Move the reading guide before the workbench tabs ----------------------
nav_anchor = '<nav aria-label="Workbench Views" class="workspace-nav">'
assert nav_anchor in html, "workspace-nav not found"
if html.find("Six Core Building Blocks") < html.find(nav_anchor):
    mid = html.find("How to Read These Diagrams")
    start = html.rfind("<details", 0, mid)
    end = html.find("</details>", mid) + len("</details>")
    block = html[start:end]
    assert "guide-card" in block, "could not isolate the reading-guide details block"
    html = html[:start].rstrip("\n") + "\n" + html[end:].lstrip("\n")
    html = html.replace(nav_anchor, block + "\n\n" + nav_anchor, 1)
    changed.append("moved reading-guide primer above the workbench tabs")

if changed:
    p.write_text(html, encoding="utf-8")
    print("Patched systems-diagnosis.html:")
    for c in changed: print("  -", c)
else:
    print("Already applied - no changes.")
