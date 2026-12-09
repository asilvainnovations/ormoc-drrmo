# Retired static pages (moved out of `public/` on 9 Dec 2026)

These pages were uploaded to `public/` on 2 Dec 2026. Each duplicates a tool that MODE already has as an app
screen (ADR-011, ADR-030, ADR-041), and none worked on the live site: the site CSP (`script-src 'self'`,
`font-src 'self'`) blocks their inline scripts, inline handlers and CDN libraries. They are kept here for
reference only and are not served. `vercel.json` redirects the old addresses:

| Old address | Now |
|---|---|
| /ics-simulator.html | /tools/ics |
| /gk-simulation.html, /gawad-kalasag.html | /tools/gk |
| /pscp.html, /pscp-digital-template.html | /tools/pscp |
| /MODE-ECHO-Simulator.html | /tools/echo |
| /MODE_Flood_Intelligence.html | /tools/flood-intelligence |
| /systems-archetypes.html | /systems-diagnosis-archetypes.html |

To bring a page back, rebuild it as an app screen or make it CSP-clean and add it to
`scripts/sync_public_shell.py` and `src/lib/staticPagesCsp.test.ts`.
