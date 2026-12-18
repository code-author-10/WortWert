# WortWerk

German–English vocabulary practice with flashcards, example sentences and scheduled reviews.

![WortWerk interface](docs/preview.png)

## Scheduling

Add words with their translation, CEFR level and an optional German example sentence. A new card is immediately due. During practice, reveal the answer and select how well you recalled it.

| Rating | Next interval |
| --- | --- |
| Again | Due today |
| Hard | Previous interval × 1.2; at least 1 day |
| Good | Previous interval × 2; at least 2 days |
| Easy | Previous interval × 3; at least 4 days |

Intervals are rounded to whole days and capped at 365 days. This is a simple interval-based scheduler, not FSRS. Cards and review records are stored in SQLite.

| Method | Endpoint |
| --- | --- |
| GET | /api/deck |
| POST | /api/cards |
| POST | /api/cards/{id}/review |
| DELETE | /api/cards/{id} |

## Local development

Python 3.11+ and Node.js 20+ are required. Run the following commands from the project directory.

Start the API:

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1`.

Start Vite in a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

- Web interface: http://localhost:5173
- API documentation: http://localhost:8000/docs

To run both on port 8000, stop the Vite server, run `npm run build` inside `frontend/` and restart Uvicorn.

The default database is `backend/app.sqlite3`. It is created on first startup with sample records. Set the `APP_DB_PATH` environment variable to change the database location. To reset, stop the API and remove the database file.

## Tests

```sh
python -m unittest discover -s tests -v
```

## Scope

React, Vite, FastAPI and SQLite. The app is intended for local, single-user use. There is no login or user isolation; add appropriate access controls before deploying to a public server.
