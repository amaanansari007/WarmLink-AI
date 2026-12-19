# Insights contract

Planner → Explore this plan → Assess current plan sends JSON to POST /Prod/insights. Trial stock is excluded. Example request

```json
{"stock":10,"requests":[{"id":"shelter-1","name":"Shelter A","need":12,"temp":3}]}
```

Illustrative HTTP 200 response

```json
{"summary":"Two blankets remain unmet.","overall_risk":"MEDIUM","shelter_insights":[{"id":"shelter-1","risk_level":"MEDIUM","risk_factors":["Two blankets short"],"explanation":"10 of 12 blankets planned."}],"allocation_explanation":"All 10 available blankets go to the only shelter."}
```

Use exactly the fields above and LOW, MEDIUM or HIGH. IDs are unique within a request. The browser maps results by ID even when response order changes. The backend recalculates allocations and validates output structure. Names, temperatures, needs, allocations and shortfalls can reach the model. Only use fictional names.

The browser cancels a pending request after 20 seconds or when leaving the dialog. Invalid responses and service errors preserve the plan. Local calculations remain available. The demo labels a half-or-greater shortage HIGH, smaller positive shortages MEDIUM and full coverage LOW. These thresholds are fixtures, not operational advice.
