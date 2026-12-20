"""Run the browser regression suite against a disposable loopback API."""
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import uvicorn

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
os.chdir(root)


def verify(folder):
    os.environ.update(
        DATABASE_URL="sqlite:///" + str(Path(folder) / "browser.db"),
        INVITE_CODE="test-invite",
        ENABLE_DEMO="0",
        GROQ_API_KEY="dummy",
        GEMINI_API_KEY="",
        LLM_PROVIDER="groq",
    )
    from api import app, engine
    import rag_index
    rag_index._model = False
    import minutes

    def reply(provider, system, message, schema):
        from agent import Step
        if schema is Step:
            if json.loads(message)["observations"]:
                return Step(tool="finish", answer="Checked participation")
            return Step(tool="speaker_stats")
        if schema is minutes.Review:
            return minutes.Review(keep=[0])
        request = json.loads(message)
        asking = bool(request["question"])
        if asking and request["question"].startswith("How did the balancing"):
            lines = request["lines"]
            assert all(any(topic in line for line in lines.values())
                       for topic in ("Architecture", "Bench testing"))
            index, quote = next((key, value) for key, value in lines.items() if "Bench testing" in value)
            return minutes.Draft(items=[{
                "kind": "answer", "text": "Check the bench evidence",
                "line": int(index), "quote": quote[:90],
            }])
        return minutes.Draft(items=[{
            "kind": "answer" if asking else "action",
            "text": "Friday" if asking else "Send the report",
            "line": 1, "quote": "Mira: I will send the report by Friday.",
            "owner": "Mira", "due": "Friday",
        }])

    import guest
    import audio_ingest

    def synthetic_audio(path, guest=False):
        assert path.stat().st_size > 0
        return {"text": "Mira: I will send the report by Friday."}

    audio_ingest.transcribe = synthetic_audio
    guest.infer = reply
    minutes.call_llm_json = reply

    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        base = "http://127.0.0.1:" + str(sock.getsockname()[1])
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        worker = threading.Thread(target=server.run, kwargs={"sockets": [sock]})
        worker.start()
        try:
            while not server.started:
                if not worker.is_alive():
                    raise RuntimeError("Test server failed to start")
                time.sleep(0.05)
            subprocess.run(["node", "frontend/tests/workspace.mjs", base], check=True)
        finally:
            server.should_exit = True
            worker.join()
            engine.dispose()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        verify(folder)
