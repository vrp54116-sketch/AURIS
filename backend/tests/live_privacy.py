"""Isolated Hub, genuine model, generated sentinel. Requires loopback Ollama."""
import logging
import secrets
import socket
import time
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from .conftest import connect, credentials


def main():
    marker = "synthetic-canary-" + secrets.token_hex(12)
    logs = StringIO()
    handler = logging.StreamHandler(logs)
    root = logging.getLogger()
    root.addHandler(handler)
    root.setLevel(logging.INFO)
    paths = []

    async def track(request):
        assert request.url.host == "127.0.0.1"
        paths.append(request.url.path)

    with TemporaryDirectory() as tmp:
        home = Path(tmp) / "hub"
        with connect(home) as client:
            engine = client.app.state.inference
            engine.client.event_hooks["request"].append(track)
            session = client.post("/v1/register", json=credentials() | {
                "grade": "7", "consent": True}).raise_for_status().json()
            headers = {"Authorization": "Bearer " + session["token"]}
            client.put("/v1/consent", json={"enabled": True}, headers=headers).raise_for_status()
            engine.state = "ready"  # bypass service startup only, never model calls
            body = dict(direction="outgoing", consent=True, text="Read my notes " + marker)
            result = client.post("/v1/analyze", headers=headers, json=body)
            assert result.status_code == 200 and marker not in result.text
            assert paths == ["/api/tags", "/api/chat"]
            assert marker not in client.get("/v1/events", headers=headers).text
            with socket.socket() as unused:
                unused.bind(("127.0.0.1", 0))
                engine.client.base_url = httpx.URL(f"http://127.0.0.1:{unused.getsockname()[1]}")
                failed = client.post("/v1/analyze", headers=headers, json=body)
                assert failed.status_code == 503 and engine.state == "offline"
        files = [p for p in home.rglob("*") if p.is_file()]
        assert files and all(marker.encode() not in p.read_bytes() for p in files)
        assert logs.getvalue() and marker not in logs.getvalue()
        print("Hub files", len(files), "log lines", len(logs.getvalue().splitlines()),
              "model paths", paths, "offline status", failed.status_code)


if __name__ == "__main__":
    start = time.monotonic()
    main()
    print("elapsed seconds", round(time.monotonic() - start, 3))
