#!/usr/bin/env python3
"""Website samt Traumwelt lokal und ohne Internet ausliefern (statt `wrangler dev`, das Cloudflare erreichen will).

    python scripts/traumwelt-offline.py            # http://127.0.0.1:8787/stella/#dream im Browser öffnen
    python scripts/traumwelt-offline.py --no-open  # nur Server

Liefert site/public/ aus (vorher `python scripts/build-site.py`). Die Traumwelt braucht kein Internet:
three.js & Co. sind in dream-<hash>.js gebündelt, Modelle/Texturen liegen unter assets/dream/.
Ohne Internet fehlen nur die Google-Schrift (Ersatzschrift) und die echte Stella-App im Handy.
"""
import functools, http.server, os, socketserver, sys, threading, webbrowser

PORT = 8787
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'public')
URL = f'http://127.0.0.1:{PORT}/stella/?fps#dream'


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


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    if not os.path.exists(os.path.join(ROOT, 'stella', 'index.html')):
        print('site/public fehlt – erst `python scripts/build-site.py` ausführen.')
        sys.exit(1)
    httpd = Server(('127.0.0.1', PORT), functools.partial(Handler, directory=ROOT))
    print(f'Traumwelt läuft offline: {URL}  (Fenster schließen zum Beenden)')
    if '--no-open' not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(URL)).start()
    httpd.serve_forever()


if __name__ == '__main__':
    main()
