# MeetingMind web app

React and Vite serve a public walkthrough and an authenticated workspace. See the [project setup](../README.md#try-it-locally) for the Python API and credentials.

From the repository root, run `npm ci --prefix frontend` and `npm run dev --prefix frontend`. Vite proxies API calls to 127.0.0.1 on port 8001. The deployed app serves the production build from FastAPI on the same origin.

## Key files

- [App](src/App.jsx) separates sample state from signed-in API requests.
- [Sample](src/sample.js) contains the fictional transcript and prewritten answers for the public demo.
- [Workspace](src/components/Workspace.jsx) handles capture, notes and agenda drafts.
- [Meeting](src/components/Meeting.jsx) connects questions, citations, recap and email editing.
- [Tasks](src/components/Tasks.jsx) handles task updates, source navigation and scheduling.

The previous experimental screens are preserved under `legacy/` for reference. They are outside the active app and build.

## Browser checks

Activate the project's Python environment and install Chrome. Run these commands from the repository root.

~~~sh
npm run lint --prefix frontend
npm run build --prefix frontend
npm test --prefix frontend
~~~

The test server uses an isolated SQLite database and simulated model output. Chrome uses a simulated microphone. The test checks public demo requests, registration, source links, tasks and mobile layout. Set `SCREENSHOTS` to an existing absolute directory to capture previews.
