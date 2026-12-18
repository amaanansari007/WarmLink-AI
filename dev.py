"""Local WarmLink launcher for the original app.App request handler."""
from http.server import ThreadingHTTPServer
from hashlib import sha256
from time import perf_counter
from app import App


class LocalHandler(App):
    timeout = 10

    def handle_one_request(self):
        self.started = perf_counter()
        super().handle_one_request()

    def reply(self, body, mime, status=200):
        tag = None
        if mime == 'text/html' and status == 200 and self.command == 'GET':
            tag = '"' + sha256(body).hexdigest() + '"'
            if self.headers.get('If-None-Match') == tag:
                status = 304
        self.send_response(status)
        if tag:
            self.send_header('ETag', tag)
            self.send_header('Cache-Control', 'private, no-cache')
        else:
            self.send_header('Cache-Control', 'no-store')
        if status != 304:
            self.send_header('Content-Type', mime + '; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if status != 304:
            self.wfile.write(body)
        elapsed = (perf_counter() - self.started) * 1000
        print(f'{self.command} {self.path} {status} - {elapsed:.1f} ms on server', flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 8000), LocalHandler) as server:
        print('Open http://127.0.0.1:8000/  |  Ctrl+C to stop', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print('Stopped.')
