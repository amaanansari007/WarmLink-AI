
import os
import uuid
from datetime import datetime, timezone

import boto3
from boto3.dynamodb.conditions import Key


def get_table():
    table_name = os.environ.get("TABLE_NAME")

    if not table_name:
        raise RuntimeError("TABLE_NAME environment variable is missing.")

    dynamodb = boto3.resource("dynamodb")
    return dynamodb.Table(table_name)


def save_request(shelter_id, shelter_name, need, temp):
    timestamp = datetime.now(timezone.utc).isoformat()
    request_id = str(uuid.uuid4())

    item = {
        "pk": "REQUESTS",
        "sk": f"REQUEST#{timestamp}#{request_id}",
        "request_id": request_id,
        "shelter_id": shelter_id,
        "shelter_name": shelter_name,
        "need": need,
        "temp": temp,
        "created_at": timestamp,
    }

    get_table().put_item(Item=item)
    return item


def get_requests():
    table = get_table()
    items = []
    params = {
        "KeyConditionExpression": Key("pk").eq("REQUESTS"),
        "ScanIndexForward": False,
    }

    while True:
        response = table.query(**params)
        items.extend(response.get("Items", []))

        last_key = response.get("LastEvaluatedKey")
        if not last_key:
            break

        params["ExclusiveStartKey"] = last_key

    return items


def save_allocation(stock, requests, allocation):
    timestamp = datetime.now(timezone.utc).isoformat()
    allocation_id = str(uuid.uuid4())

    item = {
        "pk": "ALLOCATIONS",
        "sk": f"ALLOCATION#{timestamp}#{allocation_id}",
        "allocation_id": allocation_id,
        "stock": stock,
        "requests": requests,
        "allocation": allocation,
        "created_at": timestamp,
    }

    get_table().put_item(Item=item)
    return item


def get_allocation_history():
    table = get_table()
    items = []
    params = {
        "KeyConditionExpression": Key("pk").eq("ALLOCATIONS"),
        "ScanIndexForward": False,
    }

    while True:
        response = table.query(**params)
        items.extend(response.get("Items", []))

        last_key = response.get("LastEvaluatedKey")
        if not last_key:
            break

        params["ExclusiveStartKey"] = last_key

    return items
