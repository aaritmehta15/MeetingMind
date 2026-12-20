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
