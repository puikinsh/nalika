"""Static checks shared by the build and the extracted ZIP test."""
import base64
import hashlib
from html.parser import HTMLParser
import json
from posixpath import normpath, join, dirname
import re
from urllib.parse import unquote, urlsplit, parse_qs

from package import LOCK, ASSETS, APEX, asset_dir, ROOT_FILES


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


class Page(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.links = []
        self.ids = set()
        self.version = ''
        self.sections = set()
        self.nav = set()
        self.feed(content)
        self.close()

    def handle_starttag(self, tag, attrs):
        row = dict(attrs)
        if 'id' in row:
            self.ids.add(row['id'])
        if row.get('name') == 'generator':
            self.version = row.get('content')
        if tag == 'section' and 'doc-section' in row.get('class', '').split():
            self.sections.add(row.get('id'))
        if 'data-section' in row:
            self.nav.add(row['data-section'])
        for key in ('href', 'src', 'poster'):
            if row.get(key):
                self.links.append((tag, row[key], row.get('integrity')))


def validate(files, local):
    check(ROOT_FILES <= files.keys(), 'Missing files ' + str(ROOT_FILES - files.keys()))
    info = json.loads(files['package.json'])
    version = info['version']
    lock = json.loads(files['package-lock.json'])
    check(lock['version'] == lock['packages']['']['version'] == version, 'Inconsistent versions')
    pages = {k: Page(v.decode()) for k, v in files.items() if k.endswith('.html') and not k.startswith(('tools/', 'starter/'))}
    check(json.loads(files['starter/package.json'])['version'] == version, 'Inconsistent starter version')
    guide = 'documentation/index.html'
    check(guide in pages and 'nalika/index.html' in pages, 'Missing guide or Store overview')
    check(pages[guide].sections == pages[guide].nav, 'Broken documentation navigation')
    if local:
        for name, pkg in LOCK.items():
            for path in [*pkg['notices'], *pkg['files'].values()]:
                check(files.get(asset_dir(name) + path), 'Missing asset or license ' + path)
    remote = set()
    routes = set()

    def link(page, value, tag, sri=None):
        target = urlsplit(value)
        problem = page + ' → ' + value[:180]
        if target.scheme or target.netloc:
            if target.hostname == 'preview.colorlib.com' and target.path.startswith('/theme/'):
                check(target.path.startswith('/theme/nalika-bootstrap-6-alpha-2/'), 'Stale preview ' + problem)
            if tag != 'a' and target.scheme != 'data':
                check(not local, 'Unexpected external dependency ' + problem)
                check(value in ASSETS or value == APEX or (page == guide and target.hostname in
                      ('fonts.googleapis.com', 'fonts.gstatic.com')), 'Unknown dependency ' + problem)
                remote.add(value)
            return
        dest = normpath(join(dirname(page), unquote(target.path))) if target.path else page
        if target.path.endswith('/'):
            dest = join(dest, 'index.html')
        check(dest in files, 'Broken link ' + problem)
        if page == guide and dest.startswith('nalika/') and dest in pages:
            routes.add(dest)
        if dest == guide and target.fragment:
            check(unquote(target.fragment) in pages[guide].ids, 'Missing guide section ' + problem)
        params = parse_qs(target.query, keep_blank_values=True)
        if 'theme' in params:
            check(len(params['theme']) == 1 and params['theme'][0] in ('dark', 'light', 'system'), 'Invalid theme ' + problem)
        if 'v' in params and dest.startswith('nalika/'):
            check(params['v'] == [version], 'Old cache key ' + problem)
        if sri:
            check(sri == 'sha384-' + base64.b64encode(hashlib.sha384(files[dest]).digest()).decode(),
                  'Incorrect integrity ' + problem)

    for page, doc in pages.items():
        check(doc.version == 'Nalika ' + version, 'Stale generator ' + page)
        for tag, value, sri in doc.links:
            link(page, value, tag, sri)
    if not local:
        check(set(ASSETS) <= remote, 'Unused dependency ' + str(set(ASSETS) - remote))
    missing = {p for p in pages if p.startswith('nalika/')} - routes
    check(not missing, 'Guide missing routes ' + str(missing))
    for file, body in files.items():
        if file.endswith(('.mjs', '.js')) and file.startswith(('nalika/js/', 'nalika/kit/')):
            for specifier in re.findall(r'(?:\bfrom\s*|\bimport\s*\(?\s*)["\'](\.[^"\']+)["\']', body.decode()):
                link(file, specifier, 'import')
    return f'{len(pages)} pages, {len(routes)} guide routes, {len(remote)} external asset URLs'
