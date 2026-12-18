from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .db import db, one, rows

TITLE = "WortWerk API"


@asynccontextmanager
async def lifespan(app):
    init_db()
    yield


app = FastAPI(title=TITLE, version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


def require(item):
    if item is None:
        raise HTTPException(404, "Record not found")
    return item


Level = Literal["A1", "A2", "B1", "B2", "C1"]


def init_db():
    with db() as c:
        c.executescript("""CREATE TABLE IF NOT EXISTS cards(id INTEGER PRIMARY KEY,german TEXT NOT NULL,english TEXT NOT NULL,example TEXT NOT NULL,level TEXT NOT NULL,due TEXT NOT NULL,interval_days INTEGER NOT NULL DEFAULT 0,reps INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY,card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,rating TEXT NOT NULL,day TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS meta(seed INTEGER PRIMARY KEY);""")
        if not one(c, "SELECT seed FROM meta"):
            c.executemany(
                "INSERT INTO cards(german,english,example,level,due) VALUES (?,?,?,?,?)",
                [
                    (
                        "zuverlässig",
                        "reliable",
                        "Sie ist eine zuverlässige Ärztin.",
                        "B1",
                        str(date.today()),
                    ),
                    (
                        "die Entscheidung",
                        "the decision",
                        "Die Entscheidung war nicht einfach.",
                        "B1",
                        str(date.today()),
                    ),
                    (
                        "zufrieden mit",
                        "satisfied with",
                        "Ich bin mit dem Ergebnis zufrieden.",
                        "A2",
                        str(date.today()),
                    ),
                    (
                        "die Untersuchung",
                        "the examination",
                        "Die Untersuchung dauert zehn Minuten.",
                        "B1",
                        str(date.today()),
                    ),
                    (
                        "berücksichtigen",
                        "to take into account",
                        "Wir müssen alle Faktoren berücksichtigen.",
                        "B2",
                        str(date.today()),
                    ),
                    (
                        "sich bemühen",
                        "to make an effort",
                        "Ich bemühe mich, jeden Tag Deutsch zu lernen.",
                        "B1",
                        str(date.today()),
                    ),
                ],
            )
            c.execute("INSERT INTO meta VALUES(1)")


class Card(BaseModel):
    german: str = Field(min_length=1, max_length=100)
    english: str = Field(min_length=1, max_length=140)
    example: str = Field(default="", max_length=250)
    level: Level


class Review(BaseModel):
    rating: Literal["Again", "Hard", "Good", "Easy"]


@app.get("/api/deck")
def deck():
    with db() as c:
        cards = rows(c, "SELECT * FROM cards ORDER BY due,id")
        reviews = rows(c, "SELECT * FROM reviews ORDER BY id DESC")
    today = str(date.today())
    return {
        "cards": cards,
        "due": sum(c["due"] <= today for c in cards),
        "reviewed_today": sum(r["day"] == today for r in reviews),
        "mastered": sum(c["interval_days"] >= 14 for c in cards),
        "today": today,
    }


@app.post("/api/cards", status_code=201)
def add_card(card: Card):
    with db() as c:
        cur = c.execute(
            "INSERT INTO cards(german,english,example,level,due) VALUES (?,?,?,?,?)",
            (card.german, card.english, card.example, card.level, str(date.today())),
        )
        return {"id": cur.lastrowid}


@app.post("/api/cards/{card_id}/review")
def review(card_id: int, review: Review):
    with db() as c:
        card = require(one(c, "SELECT * FROM cards WHERE id=?", (card_id,)))
        if card["due"] > str(date.today()):
            raise HTTPException(409, "Card is not due yet")
        old = card["interval_days"]
        delay = {
            "Again": 0,
            "Hard": max(1, round(old * 1.2)),
            "Good": max(2, round(old * 2)),
            "Easy": max(4, round(old * 3)),
        }[review.rating]
        delay = min(delay, 365)
        due = str(date.today() + timedelta(days=delay))
        c.execute(
            "UPDATE cards SET interval_days=?,due=?,reps=reps+1 WHERE id=?",
            (delay, due, card_id),
        )
        c.execute(
            "INSERT INTO reviews(card_id,rating,day) VALUES (?,?,?)",
            (card_id, review.rating, str(date.today())),
        )
    return {"due": due, "interval_days": delay}


@app.delete("/api/cards/{card_id}")
def delete(card_id: int):
    with db() as c:
        require(one(c, "SELECT id FROM cards WHERE id=?", (card_id,)))
        c.execute("DELETE FROM cards WHERE id=?", (card_id,))
    return {"ok": True}


# Serve the compiled SPA when available; API routes remain higher priority.
DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
