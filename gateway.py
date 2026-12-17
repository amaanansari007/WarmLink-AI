import json
from pathlib import Path
from lambda_function import lambda_handler

def handler(event, context):
    mime = "application/json"
    code = 200
    if event["httpMethod"] == "GET":
        mime = "text/html; charset=utf-8"
        body = Path(__file__).with_name("index.html").read_text(encoding="utf-8")
    else:
        try:
            body = json.dumps(lambda_handler(json.loads(event["body"]), context))
        except (ValueError, TypeError, KeyError):
            code, body = 400, '{"error":"Invalid input"}'
    return {"statusCode": code, "headers": {"Content-Type": mime}, "body": body}
