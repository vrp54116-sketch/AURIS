# AURIS backend (Python FastAPI + SQLite planned)

Stage 01 preparation skeleton: only `GET /health` exists. Real hub
(auth, consent, pairing, events) is Stage 04; AI engine Stage 05.

Run (from repo root):

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
backend/.venv/bin/uvicorn app.main:app --app-dir backend --port 8000
backend/.venv/bin/python -m pytest backend/tests -q
```

Binds loopback by default in later stages; never expose raw Ollama
(`auris-qwen`) to browsers/LAN. See `docs/ARCHITECTURE.md`.
