"""Foreground Hub with an owner-only local stop socket."""

import argparse
import fcntl
import os
import socket
import threading
from contextlib import closing

import uvicorn
from app.main import app
from app.store import HOME


def serve():
    HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
    if HOME.is_symlink() or HOME.stat().st_uid != os.getuid():
        raise SystemExit("Unsafe Hub directory")
    HOME.chmod(0o700)
    os.chdir(HOME)
    with (
        open("hub.lock", "a") as lock,
        closing(socket.socket(socket.AF_UNIX)) as control,
    ):
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if os.path.exists("control.sock"):
            os.unlink("control.sock")
        control.bind("control.sock")
        control.listen()
        server = uvicorn.Server(
            uvicorn.Config(
                app,
                host="127.0.0.1",
                port=48731,
                proxy_headers=False,
                access_log=False,
                log_level="critical",
                ws="none",
                server_header=False,
            )
        )

        def stop():
            with control.accept()[0]:
                server.should_exit = True

        threading.Thread(target=stop, daemon=True).start()
        try:
            server.run()
            if not server.started:
                raise SystemExit("Hub startup failed. Check storage and port 48731.")
        finally:
            os.unlink("control.sock")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["start", "stop"])
    os.umask(0o077)
    if parser.parse_args().command == "start":
        serve()
    else:
        os.chdir(HOME)
        with closing(socket.socket(socket.AF_UNIX)) as client:
            client.connect("control.sock")
