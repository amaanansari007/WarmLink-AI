import json
from pathlib import Path
from lambda_function import lambda_handler
def handler(event, context):
    if not isinstance(event, dict):
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": '{"error":"Invalid request"}'
        }

    method = event.get("httpMethod")

    if method == "GET":
        try:
            body = Path(__file__).with_name("index.html").read_text(encoding="utf-8")
            return {
                "statusCode": 200,
                "headers": {"Content-Type": "text/html; charset=utf-8"},
                "body": body
            }
        except OSError:
            return {
                "statusCode": 500,
                "headers": {"Content-Type": "application/json"},
                "body": '{"error":"Website file unavailable"}'
            }

    if method != "POST":
        return {
            "statusCode": 405,
            "headers": {"Content-Type": "application/json"},
            "body": '{"error":"Method not allowed"}'
        }

    try:
        raw_body = event.get("body")

        if not isinstance(raw_body, str) or not raw_body.strip():
            raise ValueError("Request body is missing.")

        request_data = json.loads(raw_body)
        result = lambda_handler(request_data, context)

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(result)
        }

    except (ValueError, TypeError, KeyError):
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": '{"error":"Invalid input"}'
        }
