"""Write the shared MODE header and footer into every static public page.

The shell lives in scripts/public-shell/header.html and footer.html. Each page in PAGES gets:
  - in <head>: /site/mode-theme.js (blocking, first), /site/mode-site.css, /site/mode-site.js (defer)
  - after <body>: the header between <!-- mode:shell-header --> markers
  - before </body>: the footer between <!-- mode:shell-footer --> markers
Running it again replaces the blocks, so a nav change is one edit here plus one run.
src/lib/staticPagesCsp.test.ts checks that every page matches the partials.

Usage: python3 scripts/sync_public_shell.py            (write)
       python3 scripts/sync_public_shell.py --check    (exit 1 if any page is out of date)
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SHELL = pathlib.Path(__file__).resolve().parent / "public-shell"

# Keep in step with SHELL_PAGES in src/lib/staticPagesCsp.test.ts.
PAGES = [
    "mode-overview.html",
    "mode-user-guide.html",
    "systems-diagnosis.html",
    "systems-diagnosis-archetypes.html",
    "validation.html",
    "404.html",
]

HEAD_THEME = '<script src="/site/mode-theme.js"></script>'
HEAD_CSS = '<link rel="stylesheet" href="/site/mode-site.css">'
HEAD_JS = '<script src="/site/mode-site.js" defer></script>'


def block(name: str) -> str:
    body = (SHELL / f"{name}.html").read_text(encoding="utf8").strip("\n")
    return f"<!-- mode:shell-{name} -->\n{body}\n<!-- /mode:shell-{name} -->"


def sync(html: str) -> str:
    # Head assets, each once.
    html = html.replace("\n" + HEAD_THEME, "")  # inserted with a leading newline
    for tag in (HEAD_THEME, HEAD_CSS, HEAD_JS):
        html = html.replace(tag + "\n", "").replace(tag, "")
    html = re.sub(r"(<meta charset=[^>]*>)", lambda m: m.group(1) + "\n" + HEAD_THEME, html, count=1, flags=re.I)
    if HEAD_THEME not in html:
        sys.exit("page has no <meta charset>")
    first_style = re.search(r"<style[\s>]|<link rel=\"stylesheet\"", html)
    head_end = html.lower().index("</head>")
    at = first_style.start() if first_style and first_style.start() < head_end else head_end
    html = html[:at] + HEAD_CSS + "\n" + html[at:]
    head_end = html.lower().index("</head>")
    html = html[:head_end] + HEAD_JS + "\n" + html[head_end:]

    for name, place in (("header", "after-body"), ("footer", "before-body-end")):
        new = block(name)
        pattern = re.compile(rf"<!-- mode:shell-{name} -->.*?<!-- /mode:shell-{name} -->", re.S)
        if pattern.search(html):
            html = pattern.sub(lambda _m: new, html, count=1)
        elif place == "after-body":
            html = re.sub(r"(<body[^>]*>)", lambda m: m.group(1) + "\n" + new, html, count=1, flags=re.I)
        else:
            end = html.lower().rindex("</body>")
            html = html[:end] + new + "\n" + html[end:]
    return html


def main() -> None:
    check = "--check" in sys.argv
    stale = []
    for page in PAGES:
        path = PUBLIC / page
        old = path.read_text(encoding="utf8")
        new = sync(old)
        if new != old:
            stale.append(page)
            if not check:
                path.write_text(new, encoding="utf8")
    if check and stale:
        sys.exit("shell out of date: " + ", ".join(stale))
    print(("checked " if check else "synced ") + str(len(PAGES)) + " pages" + (f"; updated {stale}" if stale and not check else ""))


if __name__ == "__main__":
    main()
