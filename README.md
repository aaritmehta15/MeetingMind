# MeetingMind

[![Verify MeetingMind](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml/badge.svg)](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml)

**[Explore all demos](https://meetingmind-cfsj.onrender.com/#demos)** | [Test live AI with your own meeting](https://meetingmind-cfsj.onrender.com/#try) | [Prepared sample](https://meetingmind-cfsj.onrender.com/#demo) | [Open MeetingMind](https://meetingmind-cfsj.onrender.com/) | [System design](#how-the-system-works) | [Run locally](#try-it-locally)

MeetingMind turns meeting recordings and notes into decisions, tasks and follow-up drafts. Every suggestion in the primary recap links back to a line in the transcript.

### Try the original demos without signing up

Open the [demo library](https://meetingmind-cfsj.onrender.com/#demos). Choose one of the [seven original transcripts](demo_data/) or the short Atlas example. All sample recaps are hand-written selections. You can verify them against the complete source and run the tools yourself.

| Try this | What to check |
| --- | --- |
| **Parent-child RAG** | Select Cloud migration and choose **Find matches**. Expand **Parent context** to see the matched turn inside its conversation. Follow the line link, change the query and compare scores. |
| **Extraction studio** | Inspect a quote and select a starting line. **Run live extraction** creates a new recap from the displayed excerpt, up to 3,000 characters. |
| **AI agent** | Run a quote check, then edit the quote and retry. **Ask live AI** lets the agent choose an enabled tool. Expand the result to inspect its arguments and output. |
| **Meeting analytics** | Run participation analysis and compare word shares, questions, key phrases, date mentions and estimated tone. |
| **Tasks, Gmail & Calendar** | Add a suggestion to **Tasks**. Edit its deadline or mark it complete. Open **Calendar** to prepare a 30-minute Google Calendar draft. In **Follow-up**, choose an audience and edit the Gmail draft. You control saving and sending. |
| **Compare meetings** | Search the EV architecture and bench reviews together. Check both source passages before asking a live question about the results. |

Search, direct tool tests, analytics and draft creation work without AI credits. Public search builds a temporary FAISS index per transcript. Live Q&A on long examples sends a limited selection of retrieved passages for review. The selection can miss context. Guest tasks and changes reset on exit or refresh.

[![The interactive demo library with eight meetings and six ways to test them](docs/demos.png)](https://meetingmind-cfsj.onrender.com/#demos)

### Test your own meeting

Open **Try live AI**, paste a short transcript or record up to one minute of audio, then select **Generate live recap**. Ask your own question and open a citation. Change a name or date, run the recap again and compare. The guest workspace keeps meetings and tasks in the browser until you leave or refresh.

Use non-sensitive data. Groq receives submitted audio and text. Guest requests share a server-side daily budget of 12 text requests (recaps, questions or agent runs) and six recordings, resetting at midnight UTC. Failed provider attempts count too. Each text request makes at most two model calls. Set `GUEST_TEXT_DAILY` and `GUEST_AUDIO_DAILY` to lower those limits or use zero to disable either feature. The limits apply to guests across one database, independently of signed-in use. Both use the same provider quota.

### Explore the prepared sample

1. Open the [prepared sample](https://meetingmind-cfsj.onrender.com/#demo) and select **Who sends the invitations?** in the Atlas launch review.
2. Choose **View line 4** to compare the answer with Nina's words.
3. In **Recap**, add the task. Open **Tasks**, edit its deadline and follow its source link back to the meeting.
4. In **Follow-up**, edit the draft and copy it or download your notes.

The sample buttons use fictional data and prepared answers without model calls. Typing a custom question uses live AI. Sign in with an invited account to save private meetings and use the full analysis tools. The first request can take a moment while the web service starts.

![Atlas launch review with a cited answer, suggested tasks and an unresolved question](docs/meeting.png)

### Engineering highlights

- A bounded agent selects from seven local tools, checks observations and stops on repeated calls. The public agent gets one tool call and a final response. Signed-in runs have up to five steps.
- The recap pipeline checks exact quotes and line numbers before a second model pass reviews the candidates. Unsupported answers can be withheld.
- Tasks preserve their original meeting references after edits. The API checks account ownership before linking records.
- Chrome tests check retrieval, cross-meeting results, Gmail and Calendar draft URLs, task editing, registration and microphone capture against an isolated database with simulated model responses.

## Try it locally

Use Python 3.12 and Node 24. From the repository root, create and activate a virtual environment.

~~~sh
python -m venv .venv
# Windows PowerShell
.venv\Scripts\Activate.ps1
# Linux or macOS
# source .venv/bin/activate

python -m pip install -r requirements-web.txt
npm ci --prefix frontend
npm run build --prefix frontend
~~~

Copy [.env.example](.env.example) to `.env` if you have no existing configuration. Put a [Groq key](https://console.groq.com/keys) in `GROQ_API_KEY` for transcription and Groq inference. For text generation you can instead configure `GEMINI_API_KEY` or run Ollama with the configured model on the API host. Set `LLM_PROVIDER` accordingly. Audio always uses Groq. Keys stay on the server.

~~~sh
python api.py
~~~

Open [MeetingMind](http://127.0.0.1:8001), choose **Try live AI** or create an account. Saving notes and managing tasks work without inference. For frontend development run `npm run dev --prefix frontend` alongside the API. Vite proxies API requests to port 8001.

Local storage defaults to SQLite in `app.db`. Set a strong persistent `SECRET_KEY` to keep sessions valid across restarts. Without it a new process signs sessions with a new key. New accounts start empty. Set `ENABLE_DEMO=1` only on an isolated local instance to enable the historical shared demo account.

## One meeting from start to finish

1. **Prepare** an agenda with outstanding tasks or open a saved meeting and select **Plan follow-up**. The agenda is a temporary planning aid. Download the agenda before saving to keep a copy.
2. **Capture** notes, import TXT, SRT or VTT, choose an audio file or record the microphone with permission. The microphone does not capture remote participants' system audio directly. Save a local copy of the recording before transcribing.
3. **Review** the editable timestamped transcript. Add speaker names manually where known. Choose **Save only** or **Save & create recap**. The transcript is saved before inference so a failed analysis can be retried.
4. **Check** the cited lines under each finding. Ask a specific question such as “Who will send the report?” Unsupported answers can be withheld. Exact quote matching checks the source text. A model can still misunderstand it.
5. **Follow up** by adding individual actions to Tasks, opening a calendar draft with a confirmed start time, copying an email draft or downloading Markdown. Nothing is emailed automatically. Deleting a meeting leaves independently approved tasks intact.

Use **Meetings** to search your library or compare selected transcripts. Inside a meeting, **Transcript** offers exact text and related passages. **Insights** provides participation, keywords, date mentions, estimated tone and a second summary. Word shares count labeled words. Tone estimates are based on wording and can be misleading.

## How the system works

| Component | Responsibility |
| --- | --- |
| [React workspace](frontend/src/App.jsx) | Capture, review, questions, approvals and export |
| [API](api.py) and [storage](database.py) | Authenticated user-scoped SQL queries, task management and static frontend |
| [Audio](audio_ingest.py) | Decode in temporary storage, split into ten-minute mono WAV files, transcribe with [Whisper](https://console.groq.com/docs/speech-to-text), offset timestamps and clean up |
| [Minutes](minutes.py) | Read numbered transcript sections, validate JSON and literal evidence, reconcile candidates with a second model pass and save the latest minutes |
| [Agent](agent.py) | Choose among enabled local tools, observe results and stop on completion, repeated calls or five steps |
| [Retrieval](rag_index.py) | FAISS search over individual turns with surrounding context. The web install uses hashed tokens. Install the full research dependencies for optional MiniLM embeddings |

The upload limit is 80 MiB and two hours. A saved transcript can contain 120,000 characters. Split very long paragraphs or dense recordings into smaller meetings. Processing is synchronous. Hosting timeouts, available memory and provider quotas can limit practical duration. Words at chunk boundaries can be lost. Multi-section review uses candidate passages and nearby context, so later corrections can be missed. Regenerating minutes replaces the prior result. Q&A is session-only.

## Deploy to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/aaritmehta15/MeetingMind)

Use this button to deploy your own instance with [render.yaml](render.yaml). One free web service builds React and serves it from FastAPI. Provide the following **in Render's environment settings**.

| Variable | Value |
| --- | --- |
| DATABASE_URL | Connection URL for a persistent PostgreSQL database with TLS enabled |
| GROQ_API_KEY | Server-side Groq credential |
| INVITE_CODE | Private registration code shared only with intended users |
| SECRET_KEY | Automatically generated by the blueprint |

The blueprint does not provision a database. [Render free web services](https://render.com/docs/free) have ephemeral local disks and can sleep while idle. The API refuses SQLite on Render. New tables are created on startup. Existing local records are not uploaded. Check `/health`, then sign up and run a sample meeting. Optional Gemini support requires its own environment key.

## Verification and operating limits

~~~sh
python -m unittest -v test_workspace
npm run lint --prefix frontend
npm run build --prefix frontend
# Requires Chrome and an activated Python environment
npm test --prefix frontend
~~~

[CI](.github/workflows/verify.yml) uses a temporary database and mocked model responses. For a live smoke test, record “We approved the blue design. Maya will send the report by Friday. We have not decided on a budget.” Verify the cited action, ask who sends the report and check that asking for an approved budget amount produces no invented number.

Use with trusted invitees. Before opening registration to the public, add abuse and spending controls, managed backups, retention policies and a background job queue for large uploads. Saved transcripts and tasks are readable by the database operator. Audio processing uses temporary files. The selected inference service receives transcript content. Review provider data policies before importing confidential meetings. Keep recordings, credentials, databases and private documents out of Git.

## Research and legacy tools

The [original research notes](docs/original-research.md), [implementation history](HOW_MEETINGMIND_WAS_BUILT.md), [CLI](cli.py), [AMI loader](ami_loader.py) and [evaluation scripts](eval.py) are retained. Historical claims and setup instructions describe earlier releases. Use the instructions above for the current web app. Install `requirements.txt` for the wider research environment.
