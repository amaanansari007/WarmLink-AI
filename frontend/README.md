# Frontend development

Edit shell.html, pages.html, css/, js/ and assets/ here. Run `python frontend/build.py` from the repository root. Commit the source changes and rebuilt index.html together. The Python handler serves that compiled file.

- planner.js and engine.js manage the current plan and trial calculations.
- cloud.js handles stage-aware requests, confirmation and history.
- assistant.js renders local explanations and optional [insights](ASSISTANT.md).
- operations.js, storage.js and views.js handle receipts, browser drafts, simulated assignments and presentation.
- weather.js and scenario.js support optional temperature updates and supply trials.

Use `python dev.py --mock` for shared controls. Check both themes, narrow screens, larger text and keyboard focus. See the [project README](../README.md) for tests.
