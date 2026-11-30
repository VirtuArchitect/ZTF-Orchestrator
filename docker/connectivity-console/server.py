from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from urllib.parse import urlsplit

SITE = Path('/site')

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        route = urlsplit(self.path).path
        if route == '/healthz':
            status, content, kind = 200, b'ok\n', 'text/plain; charset=utf-8'
        elif route in ('/', '/index.html', '/connectivity.html'):
            status, content, kind = 200, (SITE / 'index.html').read_bytes(), 'text/html; charset=utf-8'
        elif re.fullmatch(r'/assets/[A-Za-z0-9_-]+\.(?:js|css)', route) and (SITE / route.lstrip('/')).is_file():
            status, content = 200, (SITE / route.lstrip('/')).read_bytes()
            kind = 'text/javascript; charset=utf-8' if route.endswith('.js') else 'text/css; charset=utf-8'
        else:
            status, content, kind = 404, b'Not found\n', 'text/plain; charset=utf-8'
        self.send_response(status)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'")
        self.end_headers()
        self.wfile.write(content)

    def log_message(self, format, *args):
        # Entered addresses/URLs are never sent here; avoid logging URL queries.
        pass

ThreadingHTTPServer(('0.0.0.0', 8080), Handler).serve_forever()
