"""Stage only the files exposed by the starter. No server code or user data."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1]
out = root / 'dist/hosted'
icons = 'vendor/bootstrap-icons/1.13.1/'
assets = {
    'logo.png': 'nalika/img/logo/logosn.png',
    'shell.css': 'nalika/shell.css',
    'bootstrap.css': 'vendor/bootstrap/6.0.0-alpha.2/css/bootstrap.min.css',
    'icons.css': icons + 'bootstrap-icons.css',
    'fonts/bootstrap-icons.woff2': icons + 'fonts/bootstrap-icons.woff2',
}
for src in ['index.html', 'app.css', 'app.js', 'operations.js', 'theme.js', 'views.js']:
    assets[src] = 'starter/public/' + src
for name, src in assets.items():
    path = out / name
    if path.resolve() != path or (root / src).resolve() != root / src:
        raise ValueError(name)
    path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / src, path)
if {p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()} != set(assets):
    raise ValueError('Unexpected public files in dist/hosted')
print(len(assets), 'demo assets staged')
