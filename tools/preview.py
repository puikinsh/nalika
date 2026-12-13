"""Serve the public template directories on loopback without exposing the checkout."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = [ROOT / d for d in ('nalika', 'documentation', 'vendor')]


class PreviewServer(ThreadingHTTPServer):
    # Several dashboard tabs can request many fonts, modules and styles at once.
    request_queue_size = 64


class Preview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript'}

    def translate_path(self, path):
        part = unquote(urlsplit(path).path).lstrip('/')
        if not part or part.endswith('/'):
            part += 'index.html'
        target = (ROOT / part).resolve()
        if target.is_file() and (target == ROOT / 'index.html' or
                                 any(d in target.parents for d in PUBLIC)):
            return str(target)
        return str(ROOT / 'no-route')

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=54110)
    port = parser.parse_args().port
    server = PreviewServer(('127.0.0.1', port), Preview)
    print(f'http://127.0.0.1:{port}/nalika/workspace-home.html', flush=True)
    server.serve_forever()
