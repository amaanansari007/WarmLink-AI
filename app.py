from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import json
from lambda_function import lambda_handler

class App(BaseHTTPRequestHandler):
    def reply(self, body, mime, status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/":
            return self.send_error(404)
        self.reply(Path(__file__).with_name("index.html").read_bytes(), "text/html")

    def do_POST(self):
        if self.path != "/plan" or self.headers.get_content_type() != "application/json":
            return self.send_error(400)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                raise ValueError("Invalid request size.")
            event = json.loads(self.rfile.read(size))
            result = lambda_handler(event, None)
            self.reply(json.dumps(result).encode(), "application/json")
        except (KeyError, ValueError, TypeError) as error:
            self.reply(str(error).encode(), "text/plain", 400)

if __name__ == "__main__":
    print("Open http://127.0.0.1:8000/  •  Ctrl+C to quit".replace("•","-"))
    HTTPServer(("127.0.0.1", 8000), App).serve_forever()
