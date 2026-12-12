"""Disposable bridge smoke test. Signal readiness only after binding our own port."""

import socket
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import tempfile
from pathlib import Path

import uvicorn
from app.main import create_app

with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("127.0.0.1", 48731))
    sock.listen()
    server = uvicorn.Server(
        uvicorn.Config(
            create_app(Path(tmp) / "hub", start_model=False),
            proxy_headers=False,
            access_log=False,
            ws="none",
        )
    )
    web = ThreadingHTTPServer(
        ("127.0.0.1", 4173),
        partial(SimpleHTTPRequestHandler, directory="../apps/auris-app/dist"),
    )
    threading.Thread(target=web.serve_forever, daemon=True).start()
    print("bound", flush=True)
    server.run(sockets=[sock])
