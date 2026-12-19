# WarmLink AI
[![Live Demo](https://img.shields.io/badge/Launch-WarmLink%20AI-FF6B35?style=for-the-badge&logo=amazonwebservices&logoColor=white)](https://vkldit5kia.execute-api.ap-southeast-2.amazonaws.com/Prod/)

**Which shelters can we reach with 100 blankets when 160 are requested?** WarmLink compares distribution strategies for a winter relief coordinator in Kanpur. It shows the trade-off between covering the coldest shelters first and giving each shelter an initial share. A coordinator can test a donation, inspect remaining shortages and save a plan for review.

This is a simulation with fictional shelters. Saving a snapshot does not reserve inventory, contact volunteers or dispatch supplies.

## WarmLink in action

![WarmLink overview showing 100 blankets available, 160 requested and 62.5% coverage](docs/screenshots/overview.png)

With 100 blankets, filling the coldest shelters first leaves Shelter C with zero. WarmLink gives C eight blankets while A receives 79 and B receives 13. Both plans leave a shortage of 60.

<details>
<summary><strong>See shelter needs, the planner and the comparison</strong></summary>

### Shelter needs

![Shelter cards showing shortages of 1, 37 and 22 blankets](docs/screenshots/shelters.png)

### Planner

![The planner pairs each shelter’s request and overnight low with the proposed allocation](docs/screenshots/planner.png)

### Allocation comparison

![Coldest-first reaches two shelters. Proportional and WarmLink both reach all three with different quantities](docs/screenshots/comparison.png)

</details>

*Screenshots captured locally with fictional requests using the Python allocation engine.*

## Run a complete local demo

Use Python 3.12 in the repository root. An isolated virtual environment is recommended.

```sh
python -m pip install -r requirements.txt
python frontend/build.py
python -m unittest -q
python dev.py --mock
```

Open [Planner](http://127.0.0.1:8021/Prod/#workspace). Keep the terminal open. Stop with Ctrl+C. If the port is busy, add `--port 8022` and open the printed address.

This runs the frontend, HTTP handler, Python planner and insights validators together. It substitutes an in-memory table for DynamoDB and a deterministic sample response for Bedrock. Mock records clear on server restart. No AWS credentials are needed. Check forecast optionally contacts Open-Meteo. Manual temperatures work offline.

For the basic local planner run `python dev.py` and open [Overview](http://127.0.0.1:8000/). Shared controls require the /Prod/ path. Use the mock command above to see them locally.

## Reproduce the result

| Shelter | Low | Request | Initial target | Coldest first | WarmLink | Still needed |
|---|---:|---:|---:|---:|---:|---:|
| A | 3 °C | 80 | 20 | 80 | 79 | 1 |
| B | 6 °C | 50 | 13 | 20 | 13 | 37 |
| C | 8 °C | 30 | 8 | 0 | 8 | 22 |
| **Total** | | **160** | **41** | **100** | **100** | **60** |

1. The planner gives one blanket at a time to the least-covered eligible request until each reaches 25%, rounded up, or stock runs out. A colder temperature breaks coverage ties, followed by input order.
2. Remaining stock goes to the coldest sites first, capped at demand. In this example A receives the remaining 59 blankets.
3. Both strategies cover 62.5% of demand. WarmLink reaches three shelters instead of two, while the coldest shelter receives one fewer blanket. Reached means at least one blanket. Fully covered means all requested blankets.

Under **Explore this plan**, try 20 extra blankets. The split becomes 80, 32, 8. The original plan stays unchanged. Use **Review & confirm plan** to save requests, then explicitly confirm and inspect history. **Preview delivery** simulates volunteer assignments separately.

## Architecture

```mermaid
flowchart LR
    UI[Browser] -->|Optional Kanpur forecast| WX[Open-Meteo]
    UI -->|Same origin /Prod/| API[API Gateway]
    API --> L[Python Lambda]
    L -->|Calculate| P[Allocation rules]
    L -->|Requests and history| D[(DynamoDB)]
    L -->|Optional explanation| B[Bedrock Nova Lite]
```

The browser rounds the Kanpur overnight low to whole degrees Celsius only when requested. This city estimate covers 18:00 to 06:00 IST and may differ from site conditions. Browser storage holds draft and donation data. Simulated delivery progress is scoped to the tab. Shared snapshots contain saved request details and calculated allocations.

| Method and route under /Prod | Purpose |
|---|---|
| GET / | Serve the compiled page |
| POST /plan | Preview an allocation without writing records |
| POST /requests | Save one request version |
| GET /requests | List saved requests |
| POST /confirm | Recalculate from selected saved IDs and store a snapshot |
| GET /history | Read confirmed snapshots |
| POST /insights | Explain a recomputed plan with qualitative risk labels when enabled |

## Verification

- `python -m unittest -v` runs the Python suite, including the default-off inference guard.
- `python frontend/tests/compare.py` requires Node.js and compares the browser planner with Python over 256 cases.
- Optional browser tests use `python -m pip install playwright`, then `python -m playwright install chromium` and `python check_flow.py`. Tests start their own mock server and simulate the forecast and a service failure.
- Use `sam validate --lint` and `sam build` before considering deployment. Inspect the change set with the stack owner, especially table replacement and role changes.

## Deployment boundaries

The SAM template targets the Sydney configuration with the APAC Nova Lite profile. Paid inference defaults to disabled. A disabled or unavailable service returns HTTP 503 and the planner remains usable. The mock runner enables only its local substitute.

**Do not expose real data or enable paid inference on an unrestricted endpoint.** The template does not define user authentication or per-team data access. Add access control, request limits and cost monitoring before enabling EnablePaidInsights. Verify the model profile, destination regions, permissions and account authorization with the stack owner. Use synthetic data only. Risk labels are illustrative, and schema checks cannot guarantee accuracy. Long responses may exceed the 1,200-token output limit. Test larger lists before a live demo.

See [frontend notes](frontend/README.md), [insights contract](frontend/ASSISTANT.md) and [presentation guide](DEMO.md).

## Credits

Weather data from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). WarmLink selects the overnight minimum and rounds it. ChatGPT and Codex assisted with implementation, UI iteration, testing and documentation.
