
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json

from gateway import handler


class App(BaseHTTPRequestHandler):
    timeout = 10

    def parse_request(self):
        if not super().parse_request():
            return False
        self.path = self.path.split("?", 1)[0]
        return True

    def reply(self, result):
        body = result["body"].encode("utf-8")
        self.send_response(result["statusCode"])

        for key, value in result["headers"].items():
            self.send_header(key, value)

        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        event = {
            "httpMethod": "GET",
            "path": self.path,
            "body": None,
        }
        self.reply(handler(event, None))

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))

            if not 0 < size <= 32768:
                raise ValueError("Invalid request size.")

            raw_body = self.rfile.read(size).decode("utf-8")

            event = {
                "httpMethod": "POST",
                "path": self.path,
                "body": raw_body,
            }

            self.reply(handler(event, None))

        except (ValueError, UnicodeDecodeError):
            self.reply({
                "statusCode": 400,
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps({"error": "Invalid request"}),
            })


if __name__ == "__main__":
    import os
    os.environ["ENABLE_PAID_INSIGHTS"] = "false"
    print("Open http://127.0.0.1:8000/ - Ctrl+C to quit")
    ThreadingHTTPServer(("127.0.0.1", 8000), App).serve_forever()
