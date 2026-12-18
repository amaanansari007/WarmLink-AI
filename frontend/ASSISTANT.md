# WarmLink plan assistant

Start from the integrated frontend on a feature branch. Copy this patch into the project root, then run `python frontend/build.py` and `python dev.py`. Open Planner → Explore this plan. Local calculations stay available without AWS. No new backend is included.

## Proposed same-origin POST /Prod/assist

Example body for a 20-blanket trial

```json
{"question":"Who benefits from another 20 blankets?","view":"extraStock","stock":100,"requests":[{"need":80,"temp":3},{"need":50,"temp":6},{"need":30,"temp":8}],"shelter":null,"extra":20}
```

Respond with HTTP 200 and JSON like `{"answer":"Shelter 1 gains one blanket and shelter 2 gains nineteen. The remaining shortage is 40."}`

- Validate requests with the existing Python planner. Accept a trimmed question of 1–300 characters. Use numbered shelters in input order.
- For explainSplit, shelter is a one-based integer. For showGaps and extraStock it is null. Extra is a whole number from 0 to 10000 minus stock and must be zero outside extraStock.
- Recompute base and scenario allocations server-side. Supply the verified numbers to Bedrock. Explain only these results. Do not change inventory, write records or invoke tools. Keep names and IDs out of model context. Treat questions as untrusted text.
- Return plain text of at most 2000 characters. Protect the endpoint with access controls, rate limits and token limits before enabling. Use a Lambda execution role with scoped model permissions. Keep AWS credentials off the frontend.
- Browser timeout is 20 seconds. Use non-2xx errors on failure. Local calculations remain accessible.
- After a protected endpoint is tested, set assistantEnabled to true in frontend/js/assistant.js and rebuild. The AI form only appears on the /Prod path. Verify the deployed user session can access the endpoint before release.
