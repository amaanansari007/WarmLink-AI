# WarmLink Studio

## Install on Windows

1. Check that VS Code shows frontend-dev. Save all files and stop the server with Ctrl+C.
2. Copy the current index.html outside the project as a backup. Back up any existing frontend folder too.
3. Extract the archive into a temporary folder. Copy index.html and frontend into the folder containing app.py. Replace index.html. Keep all Python server files.
4. Run `python dev.py` or `python app.py` if dev.py is absent. Open http://127.0.0.1:8000/ in the usual browser profile. Use Ctrl+F5 once. Opening the HTML file directly will not connect to the planner.
5. To roll back, restore the backup index.html. Don't clear site data if you want to keep your draft.

## Two-minute walkthrough

- Open Overview and compare the number of shelters reached using the same stock. One blanket counts as reached. Fully covered is a separate metric.
- Open More → Try a scenario and change supply or temperature. Return to Overview to verify the draft is intact. Restart from current plan refreshes the scenario. Try a stock of zero and a surplus.
- Inspect a shelter using Why this amount? The target is 25% per request rounded up, followed by coldest first. This is a deterministic planning rule.
- Record a sample donation before confirming. Find its original receipt in Donations. The CSV export includes all donations even when filtered.
- Confirm in Planner, export the plan, then assign a sample volunteer. Mark pickup, start the trip and mark delivery. Check Impact. Only the completed job counts toward delivered blankets.

## Checks before presenting

- Use a private window for clean sample data. The three defaults with 100 blankets should give 79, 13 and 8. Change scenario supply to 150 for 80, 50 and 20 with these three defaults. With Riverside added at 20 blankets and 5 degrees, 150 gives 80, 42, 8 and 20.
- Check 360, 390, 768 and 1366 pixel widths, both themes and larger text. Open Menu on phones. Expand More and select Impact. Check the warm cream banner becomes dark teal and the image dims in dark mode. Review donation opens a form. Cancel should leave stock unchanged. Test keyboard Tab, Enter, Escape and browser Back. Inspect the print preview and CSV.
- Stop the local server, edit supply and check the retry message. Restart the server and click Retry. Check that retry does not add another donation.

## Storage and scope

Use fictional data. The original browser draft key warmLink.demo.v5 is reused. Drafts and donations are local to a browser profile and origin. Avoid editing from multiple tabs. Reset demo clears the draft and donations. Volunteer progress is session storage for this tab and confirmed plan. Changing stock or requests replaces it. Export before changing the plan. The coordinator alias and scenario are temporary. Map pins are illustrative. Planner can fetch an optional Open-Meteo city forecast. Applying it changes only the selected shelter’s temperature and recalculates the plan. There is no shared database or real dispatch in this demo.

## Development

The included index.html is ready to run. The original server needs only this file. Edit the source files here and run `python frontend/build.py` from the project root to regenerate index.html. This overwrites direct edits to index.html. Fonts, license notices and the AI-generated relief image are embedded. No additional frontend dependencies are required.

- shell.html and pages.html define the screens. css contains base styling and feature overrides.
- js/planner.js coordinates requests and navigation. js/storage.js validates and restores local data.
- js/engine.js calculates scenarios and comparison methods. js/views.js and js/scenario.js display results. js/operations.js handles receipts, exports and volunteer jobs.
- The primary plan uses POST /plan with JSON {"stock":100,"requests":[{"need":80,"temp":3}]} and expects {"allocation":[80]}. The local scenario does not call the server.
- Optional regression check with Node.js and Python 3.10+ installed, run `python frontend/tests/compare.py` against the original lambda_function.plan.
