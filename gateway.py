from decimal import Decimal
import json
import os
from pathlib import Path

from insights_service import (
    generate_insights,
    validate_insights_input,
)
from lambda_function import lambda_handler, plan
from storage import (
    save_request,
    get_requests,
    save_allocation,
    get_allocation_history,
)



def response(status, data, content_type="application/json"):
    def convert_number(value):
        if isinstance(value, Decimal):
            return int(value) if value % 1 == 0 else float(value)
        raise TypeError(f"Unsupported type: {type(value).__name__}")

    body = data if isinstance(data, str) else json.dumps(
        data, default=convert_number
    )

    return {
        "statusCode": status,
        "headers": {"Content-Type": content_type},
        "body": body,
    }



def handler(event, context):
    if not isinstance(event, dict):
        return response(400, {"error": "Invalid request"})

    method = event.get("httpMethod")
    path = event.get("resource") or event.get("path") or "/plan"

    if method == "GET" and path == "/":
        try:
            body = Path(__file__).with_name("index.html").read_text(
                encoding="utf-8"
            )
            return response(200, body, "text/html; charset=utf-8")
        except OSError:
            return response(500, {"error": "Website file unavailable"})

    if method == "GET" and path == "/requests":
        try:
            return response(200, {"requests": get_requests()})
        except Exception:
            return response(500, {"error": "Could not retrieve requests"})

    if method == "GET" and path == "/history":
        try:
            return response(
                200, {"history": get_allocation_history()}
            )
        except Exception:
            return response(500, {"error": "Could not retrieve history"})

    if method != "POST":
        return response(405, {"error": "Method not allowed"})

    try:
        raw_body = event.get("body")

        if not isinstance(raw_body, str) or not raw_body.strip():
            raise ValueError("Request body is missing.")

        data = json.loads(raw_body)

        if not isinstance(data, dict):
            raise ValueError("Invalid input.")

        if path == "/plan":
            return response(200, lambda_handler(data, context))

        if path == "/insights":
            try:
                validate_insights_input(data)
            except (ValueError, TypeError, KeyError):
                return response(400, {"error": "Invalid insights request"})

            if os.environ.get("ENABLE_PAID_INSIGHTS", "false") != "true":
                return response(503, {"error": "Insights disabled"})
            try:
                result = generate_insights(data)
                return response(200, result)
            except Exception:
                return response(503, {"error": "Insights unavailable"})

        if path == "/requests":
            shelter_id = data.get("shelter_id")
            shelter_name = data.get("shelter_name")
            need = data.get("need")
            temp = data.get("temp")

            if not isinstance(shelter_id, str) or not shelter_id.strip():
                raise ValueError("Invalid shelter ID.")

            if not isinstance(shelter_name, str) or not shelter_name.strip():
                raise ValueError("Invalid shelter name.")

            # Reuse the planner's validation rules.
            plan(need, [{"need": need, "temp": temp}])

            item = save_request(
                shelter_id.strip(),
                shelter_name.strip(),
                need,
                temp,
            )
            return response(201, {"request": item})

        
        if path == "/confirm":
            stock = data.get("stock")
            request_ids = data.get("request_ids")

            if (
                not isinstance(request_ids, list)
                or not 1 <= len(request_ids) <= 30
                or any(
                    not isinstance(rid, str) or not rid.strip()
                    for rid in request_ids
                )
                or len(set(request_ids)) != len(request_ids)
            ):
                raise ValueError("Provide 1–30 unique saved request IDs.")

            # Retrieve previously saved shelter requests.
            saved_requests = get_requests()
            requests_by_id = {
                item["request_id"]: item for item in saved_requests
            }

            # Preserve the order selected by the client.
            selected = []
            for request_id in request_ids:
                item = requests_by_id.get(request_id)
                if item is None:
                    raise ValueError("One or more saved requests were not found.")
                selected.append(item)

            # Recalculate using trusted, saved request details.
            planner_requests = [
                {
                    "need": int(item["need"]),
                    "temp": int(item["temp"])
                }
                for item in selected
            ]
            allocation = plan(stock, planner_requests)

            # Save a snapshot with shelter identities and calculated amounts.
            snapshots = [
                {
                    "request_id": item["request_id"],
                    "shelter_id": item["shelter_id"],
                    "shelter_name": item["shelter_name"],
                    "need": item["need"],
                    "temp": item["temp"],
                    "allocated": amount,
                }
                for item, amount in zip(selected, allocation)
            ]

            confirmation = save_allocation(
                stock, snapshots, allocation
            )
            return response(201, {"confirmation": confirmation})


    except (ValueError, TypeError, KeyError, json.JSONDecodeError):
        return response(400, {"error": "Invalid input"})

    except Exception:
        return response(500, {"error": "Internal server error"})

    return response(404, {"error": "Unknown endpoint"})
