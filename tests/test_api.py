import os
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ["APP_DB_PATH"] = str(Path(tmp.name) / "test.sqlite3")
from backend.main import app


class APITest(unittest.TestCase):
    def setUp(self):
        Path(os.environ["APP_DB_PATH"]).unlink(missing_ok=True)
        self.ctx = TestClient(app)
        self.client = self.ctx.__enter__()

    def tearDown(self):
        self.ctx.__exit__(None, None, None)

    def test_health(self):
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})

    def test_spaced_review(self):
        result = self.client.post(
            "/api/cards",
            json={
                "german": "das Buch",
                "english": "the book",
                "example": "Ich lese das Buch.",
                "level": "A1",
            },
        )
        self.assertEqual(result.status_code, 201)
        ident = result.json()["id"]
        due = self.client.get("/api/deck").json()["due"]
        r = self.client.post(f"/api/cards/{ident}/review", json={"rating": "Good"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["interval_days"], 2)
        self.assertEqual(r.json()["due"], str(date.today() + timedelta(days=2)))
        self.assertEqual(self.client.get("/api/deck").json()["due"], due - 1)
        self.assertEqual(
            self.client.post(
                f"/api/cards/{ident}/review", json={"rating": "Good"}
            ).status_code,
            409,
        )

    def test_again_is_immediately_due(self):
        d = self.client.get("/api/deck").json()
        ident = d["cards"][0]["id"]
        result = self.client.post(
            f"/api/cards/{ident}/review", json={"rating": "Again"}
        )
        self.assertEqual(result.json()["due"], str(date.today()))
        self.assertEqual(self.client.get("/api/deck").json()["due"], d["due"])
