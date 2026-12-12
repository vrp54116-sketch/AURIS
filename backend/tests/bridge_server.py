"""Disposable bridge smoke test. Signal readiness only after binding our own port."""

import os
import socket
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import tempfile
from pathlib import Path

import uvicorn
from app.main import create_app

lab_mode = os.environ.get("AURIS_TEST_LAB") == "1"
missing_chrome = os.environ.get("AURIS_TEST_MISSING_CHROME") == "1"
detector = (
    (
        lambda: {
            "status": "not_found",
            "browser_name": "Google Chrome",
            "version": None,
            "app_path": None,
            "method": "LaunchServices (com.google.Chrome)",
            "reason": "Desktop Google Chrome was not found (test fixture).",
        }
    )
    if missing_chrome
    else None
)
with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("127.0.0.1", 48731))
    sock.listen()
    app = create_app(Path(tmp) / "hub", start_model=lab_mode, chrome_detector=detector)
    if os.environ.get("AURIS_TEST_STAGE08") == "1":
        import sqlite3
        import time
        from fastapi.responses import JSONResponse
        from starlette.concurrency import run_in_threadpool
        from app.store import stamp

        def _update_db(sql, params):
            for _ in range(20):
                try:
                    with app.state.store.transaction() as db:
                        db.execute(sql, params)
                    return
                except sqlite3.OperationalError:
                    time.sleep(0.05)
            raise RuntimeError("Database remained locked")

        @app.middleware("http")
        async def stage08_test_hooks(request, call_next):
            if request.method == "POST" and request.url.path == "/__test/stale_seen":
                await run_in_threadpool(_update_db, "UPDATE bridges SET seen=?", (stamp(-155),))
                return JSONResponse({"ok": True})
            if request.method == "POST" and request.url.path == "/__test/expire_code":
                await run_in_threadpool(_update_db, "UPDATE bridges SET expires=?", (stamp(-1),))
                return JSONResponse({"ok": True})
            return await call_next(request)
    if lab_mode:

        @app.middleware("http")
        async def count_checks(request, call_next):
            if request.url.path == "/v1/bridge/check" and request.method == "POST":
                print("check", flush=True)
            return await call_next(request)

    server = uvicorn.Server(
        uvicorn.Config(
            app,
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
    if lab_mode:

        class Lab(SimpleHTTPRequestHandler):
            def do_GET(self):
                if not self.path.startswith("/chat-lab/"):
                    return self.send_error(404)
                self.path = self.path.removeprefix("/chat-lab")
                super().do_GET()

            def log_message(self, *args):
                pass

        lab = ThreadingHTTPServer(
            ("127.0.0.1", 5174),
            partial(Lab, directory="../apps/chat-lab/dist"),
        )
        threading.Thread(target=lab.serve_forever, daemon=True).start()
    print("bound", flush=True)
    server.run(sockets=[sock])
