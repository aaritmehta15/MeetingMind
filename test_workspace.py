"""Offline regression suite. Run in a separate process with python -m unittest test_workspace."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

folder = tempfile.TemporaryDirectory()
os.environ.update(DATABASE_URL="sqlite:///" + str(Path(folder.name)/"test.db"),
                  ENABLE_DEMO="0", INVITE_CODE="", GROQ_API_KEY="test")
from fastapi.testclient import TestClient
from api import app, engine
unittest.addModuleCleanup(folder.cleanup)
unittest.addModuleCleanup(engine.dispose)
from minutes import Draft, Review, Request, run_minutes

TEXT = "Maya: I will send it on Friday."


class Workspace(unittest.TestCase):
    def test_scope(self):
        with TestClient(app) as client:
            def register(name):
                res = client.post("/api/auth/register", json={"username": name, "password": "example123"})
                client.headers["Authorization"] = "Bearer " + res.json()["access_token"]
                self.assertEqual(client.get("/api/meetings").json(), [])
            register("first")
            saved = client.post("/api/meetings", json={"title": "Review", "transcript_text": TEXT})
            url = "/api/meetings/" + str(saved.json()["id"])
            with patch("minutes.call_llm_json", return_value=Draft(items=[])):
                self.assertEqual(client.post(url+"/minutes", json={"provider":"groq"}).status_code, 200)
            self.assertEqual(client.get("/api/meetings").json()[0]["minutes"]["items"], [])
            self.assertEqual(client.post("/api/audio", content=b"invalid").status_code, 422)
            with patch("audio_ingest.MAX_BYTES", 1):
                self.assertEqual(client.post("/api/audio", content=b"xx").status_code, 413)
            action = {"meeting_id": saved.json()["id"], "source_line": 1, "description": "Send it"}
            task = client.post("/api/tasks", json=action).json()
            self.assertEqual(task["id"], client.post("/api/tasks", json=action).json()["id"])
            edited = client.put("/api/tasks/"+str(task["id"]), json={"description":"Send report"}).json()
            self.assertEqual(edited["original"], "Send it")
            self.assertEqual(client.get("/api/tasks").json()[0]["meeting_id"], saved.json()["id"])
            first = client.headers["Authorization"]
            register("second")
            self.assertEqual(client.post("/api/tasks", json=action).status_code, 404)
            self.assertEqual(client.get("/api/tasks").json(), [])
            self.assertEqual(client.post(url+"/minutes", json={"provider":"groq"}).status_code, 404)
            self.assertEqual(client.delete(url).status_code, 404)
            self.assertEqual(client.post("/api/corpus/build",json={"folder":".."}).status_code,400)

            client.headers["Authorization"] = first
            self.assertEqual(client.delete(url).status_code, 200)
            self.assertIsNone(client.get("/api/tasks").json()[0]["meeting_id"])

    def test_review(self):
        action = dict(kind="action", text="Send it", line=1, quote=TEXT, owner="Maya", due="Tuesday")
        draft = Draft(items=[action, dict(action, line=2), dict(action, quote="made up"),
                             dict(action, text="Buy tickets")])
        with patch("minutes.call_llm_json", side_effect=[draft, Review(keep=[0, 9])]):
            report = run_minutes(TEXT, Request(provider="groq"))
        self.assertEqual(report["withheld"], 3)
        self.assertIsNone(report["items"][0]["due"])

    def test_abstention(self):
        with patch("minutes.call_llm_json", return_value=Draft(items=[])):
            result = run_minutes(TEXT, Request(provider="groq", question="Budget?"))
        self.assertEqual(result["items"], [])

    def test_agent_loop(self):
        from agent import run_agent_with_steps, Step
        steps = [Step(tool="calculator", args={"expression":"9+6"}),
                 Step(tool="finish", answer="15")]
        with patch("agent.call_llm_json", side_effect=steps):
            result = run_agent_with_steps(TEXT, "9+6", "groq", ["calculator"])
        self.assertEqual(result["answer"], "15")
        self.assertIn("15", result["steps"][0]["tool_result"])

    def test_disabled_tool(self):
        from agent import run_agent_with_steps, Step
        with patch("agent.call_llm_json", return_value=Step(tool="rag_search", args={"query":"report"})):
            result = run_agent_with_steps(TEXT, "Owner?", "groq", ["calculator"])
        self.assertEqual(len(result["steps"]), 1)
        self.assertIn("disabled",result["steps"][0]["tool_result"])
        self.assertNotIn("Maya",result["answer"])

    def test_timestamp_retrieval(self):
        from rag_index import HierarchicalRAGIndex
        with patch("rag_index._model", False):
            index = HierarchicalRAGIndex()
            index.build("[00:00] approved design\n[00:08] Maya will send report")
            self.assertIn("Maya", index.search("report", k=1)[0].child_text)

    def test_multi_part(self):
        source = "words " * 1800 + "\n" + "extra " * 1600 + "\n" + TEXT
        draft = Draft(items=[dict(kind="action", text="Send it", line=3, quote=TEXT)])
        with patch("minutes.call_llm_json", side_effect=[Draft(items=[]),draft,Review(keep=[0])]):
            result = run_minutes(source,Request(provider="groq"))
        self.assertEqual(result["parts"],2)
        self.assertEqual(result["items"][0]["line"],3)


import io
import unittest
import wave
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import patch


import guest
from database import SessionLocal
from models import Meeting

TRIAL_TEXT = "Jo: I will mail the invoice by Tuesday."


class GuestTest(unittest.TestCase):
    def setUp(self):
        from database import Base
        Base.metadata.create_all(engine)
        with SessionLocal.begin() as db:
            db.query(guest.GuestUsage).delete()

    def test_cap_and_privacy(self):
        with TestClient(app) as client, patch.dict(os.environ, GUEST_TEXT_DAILY="1"):
            with patch("guest.infer", side_effect=[
                guest_response(), review()
            ]) as infer:
                url = "/api/guest/minutes"
                self.assertEqual(client.post(url,json={"transcript":" "}).status_code,422)
                self.assertEqual(client.post(url,json={"transcript":"x"*3001}).status_code,422)
                result = client.post(url,json={"transcript":TRIAL_TEXT})
                self.assertEqual(result.json()["items"][0]["owner"],"Jo")
                self.assertEqual(client.post(url,json={"transcript":TRIAL_TEXT,"question":"When?"}).status_code,429)
                self.assertEqual(infer.call_count,2)
                self.assertEqual(client.get("/api/meetings").status_code,401)
                with SessionLocal() as db:
                    self.assertFalse(db.query(Meeting).filter_by(transcript_text=TRIAL_TEXT).count())

    def test_demo_search_context_and_tools(self):
        text = "Jo: Welcome.\n\nDr. Lee: Hello.\nMira: yellow submarine\nJo: Thanks.\nMira: Goodbye."
        with TestClient(app) as client, patch("rag_index._model", False), patch("guest.infer") as infer:
            url = "/api/guest/"
            args = {"transcript": text, "query": "yellow submarine", "k": 1}
            result = client.post(url+"search", json=args).json()["results"][0]
            self.assertEqual(result["line"], 4)
            self.assertEqual(result["lines"], [1, 3, 4, 5, 6])
            self.assertEqual(result["parent_window"].splitlines()[result["offset"]], result["child_text"])
            for key, value in [("k", 6), ("transcript", "x"*18001), ("query", " ")]:
                self.assertEqual(client.post(url+"search", json={**args, key:value}).status_code, 422)
            stats = client.post(url+"analyze", json={"transcript":text}).json()["stats"]
            self.assertEqual(stats["num_speakers"], 3)
            tool = {"transcript":text, "tool":"calculator", "value":"10+5"}
            self.assertIn("15", client.post(url+"tool", json=tool).json()["result"])
            self.assertEqual(client.post(url+"tool", json={**tool, "tool":"web_search"}).status_code, 422)
            infer.assert_not_called()
            with SessionLocal() as db:
                self.assertEqual(db.query(guest.GuestUsage).count(), 0)

    def test_demo_agent_shares_budget(self):
        from agent import Step
        args = {"transcript":TEXT, "question":"9+6", "enabled_tools":["calculator"]}
        response = [Step(tool="calculator", args={"expression":"9+6"}), Step(tool="finish", answer="15")]
        with TestClient(app) as client, patch.dict(os.environ, GUEST_TEXT_DAILY="1"), patch(
                "guest.infer", side_effect=response) as infer:
            url = "/api/guest/agent"
            self.assertEqual(client.post(url, json={**args, "enabled_tools":["get_summary"]}).status_code,422)
            data = client.post(url, json=args).json()
            self.assertEqual(data["answer"], "15")
            self.assertIn("15", data["steps"][0]["tool_result"])
            self.assertEqual(client.post("/api/guest/minutes", json={"transcript":TEXT}).status_code,429)
            self.assertEqual(infer.call_count, 2)

    def test_demo_agent_preserves_observation_when_throttled(self):
        from agent import Step
        import httpx
        error = guest.RateLimitError("limited", response=httpx.Response(
            429, request=httpx.Request("POST", "https://example.org")), body=None)
        args = {"transcript":TEXT, "question":"9+6", "enabled_tools":["calculator"]}
        with TestClient(app) as client, patch("guest.infer", side_effect=[
                Step(tool="calculator", args={"expression":"9+6"}), error, error]) as infer:
            url = "/api/guest/agent"
            data = client.post(url, json=args).json()
            self.assertIn("limit", data["answer"])
            self.assertIn("15", data["steps"][0]["tool_result"])
            self.assertEqual(client.post(url, json=args).status_code,429)
            self.assertEqual(infer.call_count, 3)

    def test_parallel_limit(self):
        def attempt(_):
            try:
                guest.reserve("text")
                return 200
            except guest.HTTPException as exc:
                return exc.status_code
        with patch.dict(os.environ, GUEST_TEXT_DAILY="2"), ThreadPoolExecutor(5) as pool:
            self.assertEqual(sorted(pool.map(attempt,range(5))),[200,200,429,429,429])

    def test_audio_limit(self):
        def recording(seconds):
            buf=io.BytesIO()
            with wave.open(buf,"wb") as stream:
                stream.setparams((1,2,16000,0,"NONE",""))
                stream.writeframes(bytes(seconds*32000))
            return buf.getvalue()
        with TestClient(app) as client, patch.dict(os.environ,GUEST_AUDIO_DAILY="1"), patch("groq.Groq") as groq:
            create=groq.return_value.audio.transcriptions.create
            create.return_value=SimpleNamespace(segments=[{"start":0,"text":TRIAL_TEXT}])
            url="/api/guest/audio"
            self.assertEqual(client.post(url,content=recording(61)).status_code,413)
            self.assertIn(TRIAL_TEXT,client.post(url,content=recording(1)).json()["text"])
            self.assertEqual(client.post(url,content=recording(1)).status_code,429)
            create.assert_called_once()


def guest_response():
    from minutes import Draft
    return Draft(items=[dict(kind="action",text="Mail the invoice",quote=TRIAL_TEXT,line=1,owner="Jo")])


def review():
    from minutes import Review
    return Review(keep=[0])
