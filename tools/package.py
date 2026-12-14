"""Reproducible Nalika distribution from tracked files or an extracted source package."""
import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256, sha512
import io
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import runpy
import subprocess
import tarfile
import tempfile
from urllib.parse import urlsplit
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = 'nalika-bootstrap-6-alpha-2'
LOCK = json.loads((ROOT / 'tools/assets.lock.json').read_text(encoding='utf-8'))
APEX = 'https://cdn.jsdelivr.net/npm/apexcharts@5.3.6/dist/apexcharts.min.js'
ASSETS = {url: (name, path) for name, pkg in LOCK.items() for url, path in pkg['files'].items()}
TAG = re.compile(r'<(?:link|script|iframe|img|source|video|audio)\b[^>]*?\b(?:href|src)="(https?://[^"]+)"[^>]*>(?:</script>)?', re.I)
ROOT_FILES = {'index.html', 'README.md', 'LICENSE.md', 'CHANGELOG.md', 'WORKSPACES.md',
              'package.json', 'package-lock.json', 'DEPENDENCIES.md'}
DIRECTORIES = {'documentation', 'nalika', 'vendor', 'screenshots', 'tests', 'tools'}


def source_files(root):
    root = root.resolve()
    if (root / '.git').exists():
        paths = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode().split('\0')
    else:
        paths = [p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()]
    starter = set(runpy.run_path(str(root / 'starter/package.py'))['FILES'])
    files = {}
    for key in paths:
        if key not in starter and key not in ROOT_FILES and key.partition('/')[0] not in DIRECTORIES:
            continue
        if any(part.startswith('.') or part in ('__pycache__', 'node_modules') for part in key.split('/')):
            continue
        path = root / key
        if path.is_symlink() or root not in path.resolve().parents:
            raise ValueError(f'Unexpected file {key}')
        files[key] = path.read_bytes()
    if not starter <= files.keys():
        raise ValueError('Missing starter files ' + str(starter - files.keys()))
    return files


def asset_dir(name):
    return 'vendor/optional/' + name.split('/')[-1] + '/' + LOCK[name]['version'] + '/'


def download(name, cache, offline):
    """Read only the specified files. Never unpack the archive or execute package code."""
    pkg = LOCK[name]
    url = pkg['archive']
    leaf = name.split('/')[-1] + '-' + pkg['version'] + '.tgz'
    if url != 'https://registry.npmjs.org/' + name + '/-/' + leaf:
        raise ValueError('Unexpected registry URL for ' + name)
    archive = cache / leaf
    if archive.is_file():
        raw = archive.read_bytes()
    elif offline:
        raise ValueError('Missing cached archive ' + leaf + '. Run npm run build:local once online.')
    else:
        raw = subprocess.check_output(['curl', '--fail', '--silent', '--show-error', '--max-time', '90',
                                       '--retry', '2', url])
    if 'sha512-' + base64.b64encode(sha512(raw).digest()).decode() != pkg['integrity']:
        raise ValueError('Checksum mismatch for ' + leaf)
    if not archive.exists():
        cache.mkdir(exist_ok=True, parents=True)
        with tempfile.NamedTemporaryFile(dir=cache, delete=False) as tmp:
            tmp.write(raw)
        Path(tmp.name).replace(archive)
    if not pkg['notices']:
        raise ValueError('Missing notices for ' + name)
    files = {}
    with tarfile.open(fileobj=io.BytesIO(raw), mode='r:gz') as package:
        for path in [*pkg['notices'], *pkg['files'].values()]:
            member = package.getmember('package/' + path)
            if '..' in PurePosixPath(path).parts or path.startswith('/') or not member.isfile():
                raise ValueError('Unexpected package member ' + path)
            files[asset_dir(name) + path] = package.extractfile(member).read()
    return files


def local_assets(files, cache, offline):
    # A local ZIP already contains its exact runtime and notices.
    if any(path.startswith('vendor/optional/') for path in files):
        return
    with ThreadPoolExecutor(max_workers=4) as pool:
        for assets in pool.map(lambda name: download(name, cache, offline), LOCK):
            files.update(assets)
    for page in list(files):
        if not page.endswith('.html') or page.startswith(('tools/', 'starter/')):
            continue

        def replace(tag):
            url = tag[1]
            if url == APEX or urlsplit(url).hostname in ('fonts.googleapis.com', 'fonts.gstatic.com'):
                return ''
            if url not in ASSETS:
                raise ValueError(f'{page} uses an unlisted asset {url}')
            name, path = ASSETS[url]
            target = asset_dir(name) + path
            return tag[0].replace(url, posixpath.relpath(target, posixpath.dirname(page)))

        html = TAG.sub(replace, files[page].decode())
        html = html.replace('<html ', '<html data-nk-assets="local" ', 1)
        files[page] = html.encode()


def write_zip(files, output):
    with zipfile.ZipFile(output, 'w') as archive:
        for key, content in sorted(files.items()):
            item = zipfile.ZipInfo(NAME + '/' + key, date_time=(2026, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, content, zipfile.ZIP_DEFLATED, compresslevel=9)


def build(root, dest, local, cache, offline=False):
    from validate import validate
    files = source_files(root)
    if local:
        local_assets(files, cache, offline)
    if not local and any(path.startswith('vendor/optional/') for path in files):
        raise ValueError('Use build:local in the local edition, or use the standard checkout for both.')
    stats = validate(files, local)
    dest.mkdir(parents=True, exist_ok=True)
    target = dest / (NAME + ('-local' if local else '') + '.zip')
    with tempfile.TemporaryDirectory(dir=dest) as folder:
        tmp = Path(folder) / target.name
        write_zip(files, tmp)
        digest = sha256(tmp.read_bytes()).hexdigest()
        tmp.replace(target)
    target.with_suffix('.zip.sha256').write_text(f'{digest}  {target.name}\n')
    print(f'{target.name}  {digest}  {len(files)} files  {stats}', flush=True)
    return target


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--local', action='store_true', help='Bundle the optional browser libraries')
    cli.add_argument('--offline', action='store_true', help='Never download missing archives')
    cli.add_argument('--cache', type=Path, default=ROOT / '.asset-cache')
    cli.add_argument('--output', type=Path, default=ROOT / 'dist')
    args = cli.parse_args()
    build(ROOT, args.output, args.local, args.cache, args.offline)
