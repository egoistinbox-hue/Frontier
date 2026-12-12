#!/usr/bin/env python3
"""
Dedicated HTTP server for the Frontier American Bison 3D Inspector.
Serves Tools/BisonViewer/index.html directly at '/' (200 OK) so previews never fall back
to the repository root's index.html, while still serving /Tools/ and /Content/.
"""

import argparse
import functools
import mimetypes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RepositoryRoot = Path(__file__).resolve().parents[2]
ViewerDir = Path(__file__).resolve().parent

mimetypes.add_type('model/gltf-binary', '.glb')
mimetypes.add_type('model/gltf+json', '.gltf')
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('text/plain', '.obj')


class BisonViewerHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def translate_path(self, path):
        clean = path.split('?', 1)[0].split('#', 1)[0]
        if clean in ('/', '/index.html'):
            return str(ViewerDir / 'index.html')
        if clean in ('/Viewer.css', '/Viewer.js'):
            return str(ViewerDir / clean.lstrip('/'))
        return super().translate_path(path)

    def log_message(self, fmt, *args):
        msg = fmt % args
        if ' 200 ' in msg or ' 304 ' in msg:
            return
        print(' ', msg)


def main():
    parser = argparse.ArgumentParser(description='Serve the Bison 3D Inspector.')
    parser.add_argument('--port', type=int, default=4176)
    parser.add_argument('--host', default='0.0.0.0')
    opts = parser.parse_args()

    handler = functools.partial(BisonViewerHandler, directory=str(RepositoryRoot))
    server = ThreadingHTTPServer((opts.host, opts.port), handler)
    print(f'Bison 3D Inspector listening on http://{opts.host}:{opts.port}/')
    server.serve_forever()


if __name__ == '__main__':
    main()
