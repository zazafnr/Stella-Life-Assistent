#!/usr/bin/env python3
"""Website samt Traumwelt lokal und ohne Internet ausliefern (statt `wrangler dev`, das Cloudflare erreichen will).

    python scripts/traumwelt-offline.py            # http://127.0.0.1:8787/stella/#dream im Browser öffnen
    python scripts/traumwelt-offline.py --no-open  # nur Server

Liefert site/public/ aus (vorher `python scripts/build-site.py`). Die Traumwelt braucht kein Internet:
three.js & Co. sind in dream-<hash>.js gebündelt, Modelle/Texturen liegen unter assets/dream/.
Ohne Internet fehlen nur die Google-Schrift (Ersatzschrift) und die echte Stella-App im Handy.
"""
import functools, http.server, os, socket, socketserver, sys, threading, webbrowser

PORT = 8787
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'public')
URL = f'http://127.0.0.1:{PORT}/stella/#dream'


class Handler(http.server.SimpleHTTPRequestHandler):
    # feste Dateitypen: Windows liefert .js aus der Registry teils als text/plain → Module laden dann nicht
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
        '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
        '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.wasm': 'application/wasm',
        '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
    }

    def log_message(self, *a):  # ruhig
        pass

    def do_GET(self):
        if self.redirect(): return
        if self.range_request(): return
        super().do_GET()

    def range_request(self) -> bool:
        """Byte-Bereiche (Film vorspulen), wie worker.js auf Cloudflare"""
        rng = self.headers.get('Range')
        if not rng or not rng.startswith('bytes='): return False
        path = self.translate_path(self.path)
        if not os.path.isfile(path): return False
        size = os.path.getsize(path)
        a, _, b = rng[6:].split(',')[0].partition('-')
        start = int(a) if a else max(0, size - int(b or 0))
        end = int(b) if a and b else size - 1
        if start >= size: self.send_response(416); self.send_header('Content-Range', f'bytes */{size}'); self.end_headers(); return True
        end = min(end, size - 1)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        with open(path, 'rb') as f:
            f.seek(start); left = end - start + 1
            while left > 0:
                chunk = f.read(min(1 << 20, left))
                if not chunk: break
                self.wfile.write(chunk); left -= len(chunk)
        return True

    def do_HEAD(self):
        if self.redirect(): return
        super().do_HEAD()

    def redirect(self) -> bool:
        """Weiterleitungen wie auf Cloudflare (site/public/_redirects), z. B. /impressum → /imprint"""
        path = self.path.split('?', 1)[0].split('#', 1)[0].rstrip('/') or '/'
        target = REDIRECTS.get(path)
        if not target: return False
        self.send_response(301)
        self.send_header('Location', target)
        self.end_headers()
        return True

    def send_error(self, code, message=None, explain=None):
        # eigene 404-Seite der Website statt Python-Standardtext
        page = os.path.join(ROOT, '404.html')
        if code == 404 and os.path.exists(page):
            body = open(page, 'rb').read()
            self.send_response(404)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            if self.command != 'HEAD': self.wfile.write(body)
            return
        super().send_error(code, message, explain)


def load_redirects() -> dict:
    out = {}
    path = os.path.join(ROOT, '_redirects')
    if os.path.exists(path):
        for line in open(path, encoding='utf-8'):
            parts = line.split()
            if len(parts) >= 2 and not line.startswith('#'): out[parts[0].rstrip('/') or '/'] = parts[1]
    return out


REDIRECTS = load_redirects()


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    # bewusst KEIN allow_reuse_address: unter Windows dürfte sonst ein zweiter Server denselben Port belegen
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):  # Windows: Port wirklich exklusiv
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def main():
    if not os.path.exists(os.path.join(ROOT, 'stella', 'index.html')):
        print('site/public fehlt – erst `python scripts/build-site.py` ausführen.')
        sys.exit(1)
    try:
        httpd = Server(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    except OSError:
        print(f'Port {PORT} ist schon belegt (läuft die Traumwelt schon in einem anderen Fenster?). Öffne {URL}')
        webbrowser.open(URL)
        sys.exit(0)
    print(f'Traumwelt läuft offline: {URL}  (Fenster schließen zum Beenden)')
    if '--no-open' not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(URL)).start()
    httpd.serve_forever()


if __name__ == '__main__':
    main()
