# WarmLink AI | Winter blanket planner

Three fictional Kanpur shelters need 160 blankets. With only 100 available, how can a coordinator keep smaller shelters from being skipped?

## Local run

Open this folder in VS Code. In Terminal > New Terminal run `python -m unittest -v`, then `python app.py`. On Windows try `py` instead of `python` if needed. Python 3.10+ recommended. No pip packages required. Visit http://127.0.0.1:8000/ and use Ctrl+C to stop.

## Rehearse

1. The 100 blanket example gives 79, 13 and 8. First target one quarter of each request rounded up (20, 13, 8). The remaining 59 go to A because it is coldest. With very low stock the target cannot be guaranteed.
2. Change B to 1 degree and recalculate. B now gets 50, A gets 42, C gets 8.
3. Change stock to 160 and recalculate. All demand is met. Confirmation is visual only. Editing clears it.

## Run with AWS SAM CLI locally

With SAM CLI installed and Docker running, run `sam validate --lint` then `sam local start-api` from this folder. Use http://127.0.0.1:3000/ instead of port 8000. The first run may need to download a runtime image. Show the SAM terminal invoking gateway.handler next to the changed browser result in the video. The template routes GET / and POST /plan to the Python Lambda adapter gateway.py. No cloud deployment required for this path.

Alternative if Docker is unavailable and you have an authorized AWS account with billing limits checked: create a Python 3.12 Lambda function using the default lambda_function.lambda_handler. Replace the editor contents with lambda_function.py, deploy the code, and test with event.json. Show the returned allocation in the demo. This tests the planner in AWS separately. The local browser still uses the local server. Remove unused resources afterward.

## Team work before submitting

- Frontend: add a comparison against a coldest-first baseline and show how many shelters receive zero under each policy. For the original case the baseline is 80, 20, 0.
- Backend: add a configurable minimum share and tests for ties and tiny stock. Keep the API and explanation consistent.
- Both: review and understand the starter, record actual contributions and tests, show AWS running and credit tools. Disclose ChatGPT/Codex assistance for starter code, UI, tests and documentation. Add credits for any further sources.

This is a rule-based simulation using synthetic data, manual temperatures and an illustrative 25% target. No trained model, live weather, persistence, authentication or real dispatch. Use demo inputs only.
