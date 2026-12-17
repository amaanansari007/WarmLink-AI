"""WarmLink blanket planner. Integer, deterministic and stateless."""
def plan(stock, requests):
    if type(stock) is not int or not 0 <= stock <= 10000:
        raise ValueError("Use 0–10000 blankets.")
    if not isinstance(requests, list) or not 1 <= len(requests) <= 30:
        raise ValueError("Enter 1–30 shelters.")
    rows = []
    for r in requests:
        if not isinstance(r, dict):
            raise ValueError("Invalid request.")
        need, temp = r.get("need"), r.get("temp")
        if type(need) is not int or not 1 <= need <= 10000:
            raise ValueError("Demand must be 1–10000.")
        if type(temp) is not int or not -50 <= temp <= 50:
            raise ValueError("Use whole degrees from -50 to 50.")
        rows.append(dict(need=need, temp=temp, give=0))
    # First pass raises the lowest coverage until every site reaches 25%.
    # Second pass fills colder sites first. Input order breaks equal ties.
    for _ in range(min(stock, sum(r["need"] for r in rows))):
        low = [r for r in rows if 4*r["give"] < r["need"]]
        if low:
            winner = min(low, key=lambda r: (r["give"]/r["need"], r["temp"]))
        else:
            winner = min((r for r in rows if r["give"] < r["need"]),
                         key=lambda r: r["temp"])
        winner["give"] += 1
    return [r["give"] for r in rows]


def lambda_handler(event, context):
    return {"allocation": plan(event["stock"], event["requests"])}
