# WarmLink AI demo and interview notes

Run `python dev.py --mock` from the project root. Open [the planner](http://127.0.0.1:8021/Prod/#workspace) in a fresh browser window. Check that you have 100 blankets and the three sample requests in the README. Use fictional data. Keep the local mock label visible.

## Two-minute walkthrough

**0:00–0:20 · Show the planner**

“We have 100 blankets for three Kanpur shelters requesting 160. If we fill the coldest shelter first, the third gets nothing. WarmLink lets a coordinator see that trade-off before committing to a plan. This demo uses a simulated Bedrock response and in-memory storage.”

**0:20–0:45 · Open Explore this plan and select Why this split?**

“We target a quarter of each request first. Rounding up gives 20, 13 and 8. That leaves 59 blankets for the coldest shelter. The final split is 79, 13 and 8. We reach all three shelters, but we still have a shortage of 60.”

**0:45–1:05 · Select Extra blankets and enter 20**

“What if a donor offers 20 more? Shelter A needs just one more blanket, so the other 19 go to B. The simulation shows 80, 32 and 8. I can explore that offer without changing our stock.”

**1:05–1:30 · Return to Why this split? and click Assess current plan (mock)**

“This assessment uses the original 100 blankets. The backend recalculates the allocation and checks the response against the shelter IDs. The sample ratings here use shortages. In the live design Bedrock explains risk, while Python keeps control of the quantities. The planner still works if the AI service is unavailable.”

**1:30–2:00 · Close the assistant. Choose Review & confirm plan, Save requests, Confirm & save plan, then View history.**

“Here I save the requests first. Confirmation creates a snapshot so our team can review the quantities later. It doesn’t contact volunteers or dispatch supplies. I built the frontend and integrated the planner, forecast and insights. My teammate built the Python allocation service and AWS backend. Together we can test the workflow before enabling live inference.”

## Interview questions

**Why does Shelter A get 79 instead of 80?** The other two rounded targets use 21 blankets. Giving A 80 would leave one target short.

**What happens if even the first round is underfunded?** The planner allocates one at a time to the least-covered eligible shelter. Ties favor colder shelters and then input order. The quarter share is a target, never a guarantee.

**Why keep the model separate?** Identical inputs should yield identical quantities. Model output can vary and may be incorrect. Coordinators can verify the numbers and continue during outages.

**What did you test?** Explain the backend suite, the JavaScript versus Python comparisons and the two browser widths. The browser checks simulate the weather, table, model and a 503 outage. Live account access and model quality need separate checks.

**What would you improve before real use?** Add authenticated team access, control request volume and cost, validate forecasts at shelter level and pilot the allocation rules with relief coordinators.
