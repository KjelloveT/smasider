# SPDX-License-Identifier: GPL-3.0-only
"""Serve a production-shaped Vyrdepil checkout or deploy directory."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
config = json.loads((root / "staticwebapp.config.json").read_text())
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8173

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".wasm": "application/wasm"}
    def end_headers(self):
        headers = dict(config["globalHeaders"])
        if self.path.startswith("/sjakk/"):
            headers.update(next(route["headers"] for route in config["routes"] if route["route"] == "/sjakk/*"))
        for name, value in headers.items():
            self.send_header(name, value)
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=root)).serve_forever()
