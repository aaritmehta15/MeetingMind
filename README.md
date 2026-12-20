# MeetingMind

[![Verify MeetingMind](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml/badge.svg)](https://github.com/aaritmehta15/MeetingMind/actions/workflows/verify.yml)

**[Open MeetingMind](https://meetingmind-cfsj.onrender.com/)** | [Try demo](https://meetingmind-cfsj.onrender.com/#demo) | [Start a meeting](https://meetingmind-cfsj.onrender.com/#new) | [Sample meetings](https://meetingmind-cfsj.onrender.com/#meetings) | [System design](#how-the-system-works) | [Run locally](#try-it-locally)

MeetingMind turns recordings and notes into decisions, tasks and follow-up drafts. Every suggestion in the main recap links back to a transcript line. Ask what changed, check the original conversation and decide what to do next.

[![MeetingMind sign-in screen with direct access to the interactive demo](docs/home.png)](https://meetingmind-cfsj.onrender.com/)

Choose **Try demo** on the sign-in or registration screen to open the Atlas launch review without an account. **Continue as guest** lets you bring your own notes or recording. To keep meetings and tasks between visits, sign in or create an account with an invitation.

## From a conversation to a follow-up

- **Capture a meeting.** Choose **Record meeting**, **Import file** or **Write notes** on Home. Switch between them without losing your notes. Use the agenda to plan what to cover. Review the text before creating the recap. You can also open a transcript without AI.
- **Find an answer.** Ask a question or search for a phrase. Expand the surrounding conversation to see who responded and whether a proposal became a decision. Compare two meetings to follow a topic over time.
- **Track commitments.** Add a suggested next step or select text in a transcript line to create a task. Edit the task, confirm its deadline and return to the source whenever you need context.
- **Follow up.** Edit the subject and body in **Follow-up**, then open Gmail. Choose **Calendar** on a task to prepare an all-day deadline or a 30-minute work block. These links prefill Google compose pages. You review and save or send there. MeetingMind has no direct access to your Google account and does not sync later changes.
- **Finish the meeting.** Choose **Finish meeting** to review outstanding tasks and download a Markdown file with the recap, linked tasks, follow-up email and transcript. Email edits stay in this tab while you move between meetings and tasks. They clear on refresh, sign-out or exit.

[![MeetingMind follow-up email and task checklist](docs/follow-up.png)](https://meetingmind-cfsj.onrender.com/#demo)

## Getting started

[Start a meeting](https://meetingmind-cfsj.onrender.com/#new) without signing up. Guest meetings and tasks last until you exit or refresh. Sign in before starting if you want a saved history. Registration on the hosted workspace requires an invitation.

The [sample library](https://meetingmind-cfsj.onrender.com/#meetings) includes eight fictional meetings with prepared recaps. In the [Atlas launch review](https://meetingmind-cfsj.onrender.com/#demo), choose **Who sends the invitations?** and follow the citation to Nina's commitment. The suggested questions in Atlas have prepared answers. Type your own question for a live response. The two [EV battery reviews](demo_data/) follow the project from architecture to bench testing.

[![Meeting library with search, open tasks and comparisons](docs/demos.png)](https://meetingmind-cfsj.onrender.com/#meetings)

## Inside MeetingMind

The Python and FastAPI backend validates summaries, decisions and action items with Pydantic schemas. A second pass reviews proposed findings after literal quote and line checks. FAISS ranks individual speaker turns and retrieves their surrounding context. The optional ReAct workflow picks from seven tools, reads their results and returns an answer with inspectable observations. Enable **Analyze participation, dates or numbers** under **Ask this meeting** to use it. Guest agent runs allow one tool and a response. Signed-in runs allow up to five steps.

Search, task editing, participation analysis and compose links work without generative AI. Live answers can omit context or misinterpret a speaker. Always review the original wording, especially for owners and dates.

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

Open [MeetingMind](http://127.0.0.1:8001), choose a capture method or sign in. Saving notes and managing tasks work without inference. For frontend development run `npm run dev --prefix frontend` alongside the API. Vite proxies API requests to port 8001.

Local storage defaults to SQLite in `app.db`. Set a strong persistent `SECRET_KEY` to keep sessions valid across restarts. Without it a new process signs sessions with a new key. New accounts start empty. Set `ENABLE_DEMO=1` only on an isolated local instance to enable the historical shared demo account.

## One meeting from start to finish

1. **Prepare** an agenda with outstanding tasks or open a saved meeting and select **Plan follow-up**. The agenda is a temporary planning aid. Download the agenda before saving to keep a copy.
2. **Capture** notes, import TXT, SRT or VTT, choose an audio file or record the microphone with permission. The microphone does not capture remote participants' system audio directly. Save a local copy of the recording before transcribing.
3. **Review** the editable timestamped transcript. Add speaker names manually where known. Choose **Save only** or **Save & create recap**. The transcript is saved before inference so a failed analysis can be retried.
4. **Check** the cited lines under each finding. Ask a specific question such as “Who will send the report?” Unsupported answers can be withheld. Exact quote matching checks the source text. A model can still misunderstand it.
5. **Follow up** by adding individual actions to Tasks, opening a calendar draft with a confirmed start time, copying an email draft or downloading Markdown. Nothing is emailed automatically. Deleting a meeting leaves independently approved tasks intact.

Use **Meetings** to search your library or compare selected transcripts. Inside a meeting, **Transcript** finds exact text and **Search** shows related passages. **Insights** provides participation, keywords, date mentions, estimated tone and a second summary. Word shares count labeled words. Tone estimates are based on wording and can be misleading.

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

Guest input is limited to 3,000 characters, 100 lines and 60 seconds of audio up to 5 MiB. Groq processes submitted audio and live AI requests. Long sample questions use retrieved excerpts. Avoid sensitive content. Public requests share a database-backed daily allowance of up to 12 text requests and six recordings, resetting at midnight UTC. Each text request makes at most two model calls. Failed provider attempts count too. Set `GUEST_TEXT_DAILY` and `GUEST_AUDIO_DAILY` to lower those limits or use zero to disable either service. Signed-in usage draws on the same provider quota independently of the guest allowance.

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
