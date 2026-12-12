"""AURIS local backend — Stage 01 preparation only.

Exposes a health endpoint so the workspace wiring can be smoke-tested.
Accounts, consent, events, AI inference and LAN mode are Stages 04/05/11.
No message text is accepted, stored or logged by this skeleton.
"""
from fastapi import FastAPI

app = FastAPI(title="AURIS backend (Stage 01 prep)")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "auris-backend", "stage": "01-prep"}
