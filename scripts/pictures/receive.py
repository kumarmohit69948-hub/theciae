"""Saves the pictures that studio.js and campus.js send from a preview page on this computer.
Run: python scripts/pictures/receive.py FOLDER   (stop it with Ctrl+C)"""
import http.server, pathlib, re, sys
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'pictures'); OUT.mkdir(parents=True, exist_ok=True)
class Receiver(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def answer(self, code):
        self.send_response(code); self.send_header('Access-Control-Allow-Origin', 'http://localhost:8637'); self.send_header('Access-Control-Allow-Headers', '*'); self.end_headers()
    def do_OPTIONS(self): self.answer(204)
    def do_POST(self):
        size, name = int(self.headers.get('Content-Length', 0)), re.fullmatch(r'/([a-z0-9-]+\.(?:jpg|png))', self.path)
        if not name or size > 12_000_000: return self.answer(400)
        (OUT / name[1]).write_bytes(self.rfile.read(size)); self.answer(200); print('saved', OUT / name[1])
http.server.HTTPServer(('127.0.0.1', 8699), Receiver).serve_forever()
