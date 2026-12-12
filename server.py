"""Private, loopback-only course launcher. The server never executes student code."""
import os
import json
import sys
import threading
import webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from datetime import datetime, timezone
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'tools' / 'market'))
from providers import collect, TERMS
from aggregate import summarize
from refresh import validate

LOCK = threading.RLock()
HISTORY = ROOT / '.local' / 'history.json'
STATUS = {'ru': {}, 'world': {}}
PORT = 8765
HOST = f'127.0.0.1:{PORT}'
URL = 'http://' + HOST
ALLOWED = {'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8',
           '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.pdf':'application/pdf',
           '.json':'application/json','.woff2':'font/woff2','.ico':'image/x-icon',
           '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf',
           '.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'}

def history():
    return json.loads(HISTORY.read_text('utf-8')) if HISTORY.exists() else []

def refresh(market):
    try:
        pages = []
        for record in collect(market):
            pages.append(record)
            with LOCK:
                STATUS[market].update(term=record['term'], page=record['page'],
                    pages=len(pages), raw=sum(len(p['items']) for p in pages))
        snap = summarize(market, pages)
        validate(snap)
        if not pages or set(snap['queries']) != set(TERMS[market]) or not any(row['count'] for row in snap['rows']):
            raise ValueError('Пустой результат')
        with LOCK:
            snapshots = history()
            snap['retrieved'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
            snapshots.append(snap)
            HISTORY.parent.mkdir(exist_ok=True)
            temp = HISTORY.with_suffix('.tmp')
            temp.write_text(json.dumps(snapshots, ensure_ascii=False), 'utf-8')
            os.replace(temp, HISTORY)
            STATUS[market].update(running=False, completed=snap['retrieved'])
    except Exception as exc:
        print(market, type(exc).__name__, str(exc), flush=True)
        with LOCK:
            STATUS[market].update(running=False, error='Сбор прервался. Сохранён предыдущий срез. Проверь интернет и повтори позже.')

def begin():
    with LOCK:
        if any(s.get('running') for s in STATUS.values()):
            return
        for key in STATUS:
            STATUS[key] = dict(running=True, pages=0, raw=0)
            threading.Thread(target=refresh, args=(key,), daemon=True).start()

class Handler(BaseHTTPRequestHandler):
    def send_body(self, body, mime='application/json; charset=utf-8'):
        if not isinstance(body,bytes):
            body=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host') != HOST:
            return self.send_error(403)
        path=urlsplit(self.path).path
        if path=='/api/status':
            with LOCK:
                return self.send_body({'status':STATUS,'history':history()})
        name=path.lstrip('/') or 'index.html'
        base=ROOT
        if name.startswith('hardware/'):
            base=(ROOT.parent/'put-samuraya'/'docs').resolve()
            name=name.removeprefix('hardware/')
            if not (base/'tracks.html').is_file():
                self.send_response(302)
                self.send_header('Location','https://statura-v.github.io/put-samuraya/tracks.html')
                self.end_headers()
                return
        target=(base / name).resolve()
        if (not target.is_relative_to(base) or target.suffix not in ALLOWED or
            not target.is_file() or any(piece.startswith('.') for piece in target.relative_to(base).parts)):
            return self.send_error(404)
        self.send_body(target.read_bytes(),ALLOWED[target.suffix])

    def do_POST(self):
        if (self.path!='/api/refresh' or self.headers.get('Host') != HOST or
            self.headers.get('Origin') != URL or self.headers.get('X-Course')!='refresh'):
            return self.send_error(403)
        begin()
        self.send_body({'started':True})

    def log_message(self, fmt, *args):
        if self.command=='POST':
            super().log_message(fmt,*args)

if __name__=='__main__':
    try:
        server=ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    except OSError:
        with urlopen(URL+'/api/status',timeout=3) as active:
            data=json.load(active)
        if set(data.get('status',{}))=={'ru','world'} and 'history' in data:
            webbrowser.open(URL)
            sys.exit(0)
        raise
    print(f'Coding Teach   {URL}   Ctrl+C to stop',flush=True)
    if '--no-browser' not in sys.argv:
        webbrowser.open(URL)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
