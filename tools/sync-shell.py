"""Refresh the checked-in navigation and toolbar in the static dashboard pages."""
import argparse
from html import escape
import json
from pathlib import Path
import re
from string import Template

ROOT = Path(__file__).resolve().parent
GROUPS = json.loads((ROOT / "navigation.json").read_text())
START = Template((ROOT / "shell-start.html").read_text().strip())
HEADER = (ROOT / "shell-header.html").read_text().strip()
PAGES = ROOT.parent / "nalika"

def navigation(page):
    current = "location" if page == "index-3.html" else "page"
    if page in {"projects.html", "index-3.html"}:
        page = "index-2.html"
    groups = []
    for group in GROUPS:
        links = []
        for title, target in group["pages"]:
            if not (PAGES / target).is_file():
                raise ValueError(f"Unknown navigation route: {target}")
            active = f' aria-current="{current}"' if target == page else ""
            links.append(f'        <a href="{escape(target)}"{active}>{escape(title)}</a>')
        opened = " open" if any(target == page for _, target in group["pages"]) else ""
        groups.append(
            f'    <details{opened}>\n'
            f'      <summary><i class="bi {escape(group["icon"])}" aria-hidden="true"></i>'
            f'<span>{escape(group["title"])}</span><i class="bi bi-chevron-down nk-chevron" aria-hidden="true"></i></summary>\n'
            '      <div class="nk-navigation-links">\n' + "\n".join(links) + '\n      </div>\n    </details>'
        )
    return "\n".join(groups)

def breadcrumb(page):
    # Older URLs render the same examples as their corresponding navigation entries.
    aliases = {"peity.html": "sparkline.html", "projects.html": "index-2.html"}
    target = aliases.get(page, page)
    title = next(title for group in GROUPS for title, path in group["pages"] if path == target)
    return (
        '<nav class="nk-breadcrumb" aria-label="Breadcrumb">\n'
        '  <a href="index.html"><i class="bi bi-house" aria-hidden="true"></i> Overview</a>\n'
        '  <i class="bi bi-chevron-right" aria-hidden="true"></i>\n'
        f'  <span aria-current="page">{escape(title)}</span>\n'
        '</nav>'
    )

def refresh(html, name, markup):
    pattern = rf"<!-- nk:{name} -->.*?<!-- /nk:{name} -->"
    replacement = f"<!-- nk:{name} -->\n{markup}\n<!-- /nk:{name} -->"
    updated, count = re.subn(pattern, lambda _: replacement, html, flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one {name} block, found {count}")
    return updated

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check generated markup without editing files")
    check = parser.parse_args().check
    stale = []
    count = 0
    for page in sorted(PAGES.glob("*.html")):
        html = page.read_text()
        if "<!-- nk:sidebar -->" not in html:
            continue
        count += 1
        new = refresh(html, "sidebar", START.substitute(navigation=navigation(page.name)))
        new = refresh(new, "toolbar", HEADER)
        if "<!-- nk:breadcrumb -->" in html:
            new = refresh(new, "breadcrumb", breadcrumb(page.name))
        if new != html:
            stale.append(page.name)
            if not check:
                page.write_text(new)
    if check and stale:
        raise SystemExit("Shared UI needs regeneration: " + ", ".join(stale))
    print(f"{count} pages use the shared Nalika sidebar and toolbar.")

if __name__ == "__main__":
    main()
