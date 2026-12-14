"""Build the standalone starter from a closed list. Keep data and local files out."""
import hashlib
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = 'nalika-operations-starter'
FILES = [
    'LICENSE.md', 'starter/README.md', 'starter/package.json', 'starter/package.py',
    'starter/database.mjs', 'starter/rules.mjs', 'starter/identity.mjs', 'starter/schema.mjs', 'starter/operations.mjs', 'starter/orders.mjs', 'starter/server.mjs',
    'starter/public/index.html', 'starter/public/app.css', 'starter/public/app.js',
    'starter/public/theme.js', 'starter/public/views.js', 'starter/public/operations.js',
    'starter/screenshots/orders.png', 'starter/screenshots/order-phone.png',
    'starter/screenshots/support.png', 'starter/screenshots/return-phone.png',
    'starter/tests/api.test.mjs', 'starter/tests/browser.mjs', 'starter/tests/operations.mjs', 'starter/tests/demo.mjs',
    'nalika/shell.css', 'nalika/img/logo/logosn.png',
    'nalika/js/workspace/access-model.mjs', 'nalika/js/workspace/examples.mjs',
    'nalika/js/workspace/model.mjs', 'nalika/js/workspace/return-model.mjs',
    'vendor/bootstrap/6.0.0-alpha.2/LICENSE', 'vendor/bootstrap/6.0.0-alpha.2/css/bootstrap.min.css',
    'vendor/bootstrap-icons/1.13.1/LICENSE', 'vendor/bootstrap-icons/1.13.1/bootstrap-icons.css',
    'vendor/bootstrap-icons/1.13.1/fonts/bootstrap-icons.woff2',
]

if __name__ == '__main__':
    dest = ROOT / 'dist'
    dest.mkdir(exist_ok=True)
    target = dest / (NAME + '.zip')
    with zipfile.ZipFile(target, 'w') as archive:
        for path in sorted(FILES):
            src = ROOT / path
            if src.resolve() != src:
                raise ValueError('Expected regular project file ' + path)
            info = zipfile.ZipInfo(NAME + '/' + path, (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, src.read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=9)
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix('.zip.sha256').write_text(f'{digest}  {target.name}\n')
    print(target.name, len(FILES), 'files', digest)
