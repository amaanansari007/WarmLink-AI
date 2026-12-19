"""Local planner. Use --mock for a stage-shaped, in-memory integration demo."""
import argparse
import json
import os
import secrets
from contextlib import ExitStack
from http.server import ThreadingHTTPServer
from threading import Lock
from unittest.mock import patch

from app import App


class MemoryTable:
    def __init__(self):
        self.lock = Lock()
        self.items = []

    def put_item(self, Item):
        with self.lock:
            self.items.append(Item)

    def query(self, KeyConditionExpression, **kwargs):
        partition = KeyConditionExpression.get_expression()["values"][1]
        with self.lock:
            return {"Items": [r for r in reversed(self.items) if r["pk"] == partition]}


class DemoModel:
    def converse(self, messages, **kwargs):
        rows = json.loads(messages[0]["content"][0]["text"])["shelters"]
        missing = sum(r["shortfall"] for r in rows)
        items = []
        for row in reversed(rows):  # Deliberately exercise ID-based matching.
            gap = row["shortfall"]
            risk = "HIGH" if gap * 2 >= row["need"] else "MEDIUM" if gap else "LOW"
            items.append({
                "id": row["id"], "risk_level": risk,
                "risk_factors": [f"{gap} still needed"] if gap else [],
                "explanation": f'{row["allocated"]} of {row["need"]} planned at {row["temperature_c"]} °C.',
            })
        levels = ["LOW", "MEDIUM", "HIGH"]
        result = {
            "summary": f"Mock response · {missing} blankets still needed. Sample ratings use shortfall only.",
            "overall_risk": max((r["risk_level"] for r in items), key=levels.index),
            "shelter_insights": items,
            "allocation_explanation": "WarmLink targets a quarter of each request first, then prioritizes colder shelters.",
        }
        return {"output": {"message": {"content": [{"text": json.dumps(result)}]}}}


class LocalHandler(App):
    def parse_request(self):
        if not super().parse_request():
            return False
        if self.server.demo:
            if not self.path.startswith("/Prod/"):
                self.send_error(404)
                return False
            self.path = self.path[len("/Prod"):]
        elif self.path not in ("/", "/plan"):
            self.send_error(404)
            return False
        return True

    def reply(self, result):
        if self.server.demo and result["headers"]["Content-Type"].startswith("text/html"):
            body = result["body"]
            for old, new in [
                ("AWS workspace", "Local mock · No AWS calls"),
                ("Saved to AWS", "Saved in demo memory"),
                ("saving to AWS", "saving in demo memory"),
                ("Shared saves go to AWS", "Demo saves clear on restart"),
                ("AI insights", "AI insights (mock)"),
                ("Assess current plan", "Assess current plan (mock)"),
                ("warmLink.demo.v5", "warmLink.mock." + self.server.run_id),
                ("wl.batch", "wl.mock." + self.server.run_id),
            ]:
                body = body.replace(old, new)
            result = dict(result, body=body)
        super().reply(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mock", action="store_true")
    parser.add_argument("--port", type=int)
    args = parser.parse_args()
    port = args.port if args.port is not None else (8021 if args.mock else 8000)
    with ExitStack() as stack:
        os.environ["ENABLE_PAID_INSIGHTS"] = "true" if args.mock else "false"
        if args.mock:
            table = MemoryTable()
            stack.enter_context(patch("storage.get_table", return_value=table))
            stack.enter_context(patch("insights_service.boto3.client", return_value=DemoModel()))
        server = stack.enter_context(ThreadingHTTPServer(("127.0.0.1", port), LocalHandler))
        server.demo = args.mock
        server.run_id = secrets.token_hex(6)
        path = "/Prod/#workspace" if args.mock else "/"
        print(f"Open http://127.0.0.1:{server.server_port}{path}  |  Ctrl+C to stop", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
