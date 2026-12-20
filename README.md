# MeetingMind

[![Verify MeetingMind](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml/badge.svg)](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml)
[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/aaritmehta15/MeetingMind)

MeetingMind turns a recording or transcript into reviewable minutes. Follow a decision back to the original words, ask a question, approve a task and prepare the next meeting.

![A fictional launch review showing a cited answer, an approved task and an unresolved budget](docs/meeting.png)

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

Open [MeetingMind](http://127.0.0.1:8001), create an account and choose **Try sample**. Saving notes and managing tasks work without inference. For frontend development run `npm run dev --prefix frontend` alongside the API. Vite proxies API requests to port 8001.

Local storage defaults to SQLite in `app.db`. Set a strong persistent `SECRET_KEY` to keep sessions valid across restarts. Without it a new process signs sessions with a new key. New accounts start empty. Set `ENABLE_DEMO=1` only on an isolated local instance to enable the historical shared demo account.

## One meeting from start to finish

1. **Prepare** an agenda with outstanding tasks or open a saved meeting and select **Plan follow-up**. The agenda is a temporary planning aid. Copy anything you want to keep before saving.
2. **Capture** notes, import TXT, SRT or VTT, choose an audio file or record the microphone with permission. The microphone does not capture remote participants' system audio directly. Save a local copy of the recording before transcribing.
3. **Review** the editable timestamped transcript. Add speaker names manually where known. Choose **Save only** or **Save & create minutes**. The transcript is saved before inference so a failed analysis can be retried.
4. **Check** the cited lines under each finding. Ask a specific question such as “Who will send the report?” Unsupported answers can be withheld. Exact quote matching checks the source text. A model can still misunderstand it.
5. **Follow up** by adding individual actions to Tasks, opening a calendar draft with a confirmed start time, copying an email draft or downloading Markdown. Nothing is emailed automatically. Deleting a meeting leaves independently approved tasks intact.

**Intelligence** retains the multi-tool agent, speaker and keyword analytics, retrieval explorer and cross-meeting search. **Extraction studio** retains structured extraction, quote inspection and email templates. These exploratory views use different checks from the primary minutes workflow. Speaker shares count words. Sentiment is a lexical estimate. Use the original transcript to resolve ambiguity.

## How the system works

| Component | Responsibility |
| --- | --- |
| [React workspace](frontend/src/components/Workspace.jsx) | Capture, review, questions, approvals and export |
| [API](api.py) and [storage](database.py) | Authenticated user-scoped SQL queries, task management and static frontend |
| [Audio](audio_ingest.py) | Decode in temporary storage, split into ten-minute mono WAV files, transcribe with [Whisper](https://console.groq.com/docs/speech-to-text), offset timestamps and clean up |
| [Minutes](minutes.py) | Read numbered transcript sections, validate JSON and literal evidence, reconcile candidates with a second model pass and save the latest minutes |
| [Agent](agent.py) | Choose among enabled local tools, observe results and stop on completion, repeated calls or five steps |
| [Retrieval](rag_index.py) | FAISS search over individual turns with surrounding context. The web install uses hashed tokens. Install the full research dependencies for optional MiniLM embeddings |

The upload limit is 80 MiB and two hours. A saved transcript can contain 120,000 characters. Split very long paragraphs or dense recordings into smaller meetings. Processing is synchronous. Hosting timeouts, available memory and provider quotas can limit practical duration. Words at chunk boundaries can be lost. Multi-section review uses candidate passages and nearby context, so later corrections can be missed. Regenerating minutes replaces the prior result. Q&A is session-only.

## Deploy to Render

Use the deploy button above with [render.yaml](render.yaml). One free web service builds React and serves it from FastAPI. Provide the following **in Render's environment settings**.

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
~~~

[CI](.github/workflows/verify.yml) uses a temporary database and mocked model responses. For a live smoke test, record “We approved the blue design. Maya will send the report by Friday. We have not decided on a budget.” Verify the cited action, ask who sends the report and check that asking for an approved budget amount produces no invented number.

Use with trusted invitees. Before opening registration to the public, add abuse and spending controls, managed backups, retention policies and a background job queue for large uploads. Saved transcripts and tasks are readable by the database operator. Audio processing uses temporary files. The selected inference service receives transcript content. Review provider data policies before importing confidential meetings. Keep recordings, credentials, databases and private documents out of Git.

## Research and legacy tools

The [original research notes](docs/original-research.md), [implementation history](HOW_MEETINGMIND_WAS_BUILT.md), [CLI](cli.py), [AMI loader](ami_loader.py) and [evaluation scripts](eval.py) are retained. Historical claims and setup instructions describe earlier releases. Use the instructions above for the current web app. Install `requirements.txt` for the wider research environment.
