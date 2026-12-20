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
            register("second")
            self.assertEqual(client.post(url+"/minutes", json={"provider":"groq"}).status_code, 404)
            self.assertEqual(client.delete(url).status_code, 404)
            self.assertEqual(client.post("/api/corpus/build",json={"folder":".."}).status_code,400)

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
