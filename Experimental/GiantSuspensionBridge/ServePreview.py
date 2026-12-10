#!/usr/bin/env python3
"""Preview HTTP server for GiantSuspensionBridge.html (binds 0.0.0.0)."""

import argparse
import http.server
import mimetypes
import os
import pathlib
import socketserver
import urllib.parse

HERE = pathlib.Path(__file__).resolve().parent

mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/javascript", ".js")


class PreviewRequestHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, raw_path: str) -> str:
        clean = urllib.parse.unquote(raw_path.split("?", 1)[0].split("#", 1)[0])
        if clean in ("/", "/index.html"):
            return str(HERE / "GiantSuspensionBridge.html")
        return str(HERE / clean.lstrip("/"))

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt: str, *args) -> None:
        pass


class ReusableTCPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=8090)
    args = parser.parse_args()
    os.chdir(HERE)
    with ReusableTCPServer((args.host, args.port), PreviewRequestHandler) as srv:
        print(f"Serving GiantSuspensionBridge at http://{args.host}:{args.port}/")
        srv.serve_forever()


if __name__ == "__main__":
    main()
