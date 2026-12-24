"""The field guide in admin/: every local link and image resolves in what GitHub Pages publishes."""

import re
from urllib.parse import urlsplit

from tvcsim.cport import REPO

ADMIN = REPO / "admin"
PAGES = sorted(ADMIN.glob("*.html"))


def published_folders() -> set[str]:
    workflow = (REPO / ".github" / "workflows" / "pages.yml").read_text()
    copied = re.search(r"cp -r (.+) _site/\n", workflow)
    assert copied
    return set(copied.group(1).split())


def test_guide_is_published():
    assert "admin" in published_folders()
    assert (ADMIN / "index.html") in PAGES


def test_every_local_link_resolves_to_a_published_file():
    published = published_folders()
    bad = []
    for page in PAGES:
        for ref in re.findall(r'(?:href|src)="([^"]+)"', page.read_text()):
            url = urlsplit(ref)
            if url.scheme or url.netloc or not url.path:
                continue
            target = (page.parent / url.path).resolve()
            if not target.is_file() or target.relative_to(REPO).parts[0] not in published:
                bad.append((page.name, ref))
    assert bad == []


def test_contents_and_pager_list_every_chapter():
    chapters = [p.name for p in PAGES if p.name != "index.html"]
    contents = (ADMIN / "index.html").read_text()
    pager = (ADMIN / "assets" / "site.js").read_text()
    assert [c for c in chapters if f'href="{c}"' not in contents] == []
    assert [c for c in chapters if f"'{c}'" not in pager] == []
