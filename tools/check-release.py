"""Build twice, check both archives, then test the extracted copies over HTTP."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
import zipfile

from package import ROOT, NAME, source_files
from validate import validate, check


def compare(first, second):
    a, b = first.read_bytes(), second.read_bytes()
    check(a == b, 'Repeated builds differ: ' + first.name)
    digest = hashlib.sha256(a).hexdigest()
    for path in (first, second):
        check(path.with_suffix('.zip.sha256').read_text() == f'{digest}  {path.name}\n', 'Bad checksum')
    return digest


def extract(archive, directory, local):
    with zipfile.ZipFile(archive) as package:
        members = package.namelist()
        check(len(members) == len(set(members)), 'Duplicate ZIP paths')
        check(package.testzip() is None, 'ZIP CRC mismatch')
        for key in members:
            check(key.startswith(NAME + '/') and '\\' not in key and
                  not any(x in ('.','..','') for x in key.split('/')), 'Invalid ZIP path')
        package.extractall(directory)
    source = directory / NAME
    files = source_files(source)
    check(len(files) == len(members), 'Unexpected package contents')
    validate(files, local)
    return source


@contextmanager
def serve(source):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    url = f'http://127.0.0.1:{port}/nalika/'
    process = subprocess.Popen(['node', 'tools/table-preview.mjs', str(port)], cwd=source,
                               stdout=subprocess.DEVNULL)
    try:
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError('Preview exited before serving ' + url)
            try:
                with urlopen(url, timeout=1) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(.05)
        else:
            raise TimeoutError('No response from ' + url)
        yield url
    finally:
        process.terminate()
        process.wait(timeout=10)


def run_browser(source, edition, workers):
    suites = ['distribution', 'analytics', 'gallery', 'journeys', 'tables', 'access', 'returns', 'locale',
              'builder', 'theme', 'layout', 'polish']
    with serve(source) as base:
        env = dict(os.environ, BASE=base, EDITION=edition, NALIKA_OFFLINE='1',
                   NODE_PATH=str(ROOT / 'node_modules'))
        env.pop('STATIC_BASE', None)

        def run(suite):
            result = subprocess.run(['node', f'tests/{suite}.cjs'], cwd=source, env=env, text=True,
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=360)
            print(edition, suite, 'failed' if result.returncode else 'passed', flush=True)
            if result.returncode or suite in ('distribution', 'analytics'):
                print(result.stdout.strip(), flush=True)
            return result.returncode == 0

        with ThreadPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(run, suites))
        failed = [s for s, ok in zip(suites, results) if not ok]
        check(not failed, f'{edition} tests failed: {failed}')
    return suites


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true', help='Require cached asset archives')
    parser.add_argument('--cache', type=Path, default=ROOT / '.asset-cache')
    parser.add_argument('--jobs', type=int, choices=range(1, 7), default=3)
    args = parser.parse_args()
    dest = ROOT / 'dist'
    dest.mkdir(exist_ok=True)
    report = dest / 'verification.json'
    report.write_text(json.dumps({'status':'incomplete'}) + '\n')
    result = {}
    files = source_files(ROOT)
    subprocess.run([sys.executable, '-B', 'tools/sync-shell.py', '--check'], cwd=ROOT, check=True)
    subprocess.run(['node', '--test', *sorted(str(p) for p in (ROOT / 'tests').glob('*.test.mjs'))],
                   cwd=ROOT, check=True)
    subprocess.run(['node', 'tools/sync-examples.mjs', '--check'], cwd=ROOT, check=True)
    local_only = any(k.startswith('vendor/optional/') for k in files)
    with tempfile.TemporaryDirectory(prefix='nalika-release-') as tmp:
        stage = Path(tmp)
        # Separate clean roots include only package sources. No copied dependencies or build outputs.
        for run in ('first','second'):
            root = stage / run
            for key, data in files.items():
                target = root / key
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
        for edition in (['local'] if local_only else ['standard','local']):
            local = edition == 'local'
            name = NAME + ('-local' if local else '') + '.zip'
            for run in ('first','second'):
                command = [sys.executable, '-B', 'tools/package.py', '--cache', str(args.cache.resolve())]
                if local:
                    command.append('--local')
                if args.offline or run == 'second':
                    command.append('--offline')
                subprocess.run(command, cwd=stage / run, check=True)
            a, b = (stage / run / 'dist' / name for run in ('first','second'))
            digest = compare(a,b)
            source = extract(a, stage / edition, local)
            suites = run_browser(source, edition, args.jobs)
            result[edition] = {'archive':name, 'sha256':digest, 'bytes':a.stat().st_size,
                               'identicalBuilds':2,'suites':suites}
        check(source_files(ROOT) == files, 'Sources changed during verification. Run again.')
        for record in result.values():
            name = record['archive']
            for file in (name, name+'.sha256'):
                (dest / file).write_bytes((stage / 'first' / 'dist' / file).read_bytes())
    report.write_text(json.dumps({'status':'passed','version':json.loads(files['package.json'])['version'],
                                  'editions':result},indent=2)+'\n')
    print(report.read_text())


if __name__ == '__main__':
    main()
