"""Standalone live restart check. Run with the normal Hub stopped."""

import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from .conftest import credentials


@contextmanager
def running(home):
    env = dict(os.environ, HOME=home, AURIS_LAN_ADDR="")
    command = [sys.executable, str(Path(__file__).parents[1] / "hub.py")]
    with subprocess.Popen(
        [*command, "start"], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT
    ) as proc:
        try:
            for _ in range(100):
                if proc.poll() is not None:
                    raise RuntimeError("Hub exited before startup")
                try:
                    if client.get("health").is_success:
                        break
                except httpx.ConnectError:
                    pass
                time.sleep(0.1)
            else:
                raise RuntimeError("Startup timeout")
            yield
            subprocess.run([*command, "stop"], check=True, env=env)
            assert proc.wait(10) == 0
            assert proc.stdout.read() == b""
        finally:
            if proc.poll() is None:
                proc.terminate()


if __name__ == "__main__":
    with socket.socket() as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(("127.0.0.1", 48731))
    with (
        TemporaryDirectory() as home,
        httpx.Client(base_url="http://127.0.0.1:48731/v1/", trust_env=False) as client,
    ):
        with running(home):
            data = (
                client.post(
                    "register", json=credentials() | {"grade": "6", "consent": True}
                )
                .raise_for_status()
                .json()
            )
            auth = {"Authorization": "Bearer " + data["token"]}
            assert (
                client.post(
                    "events", json={"message": "fixture"}, headers=auth
                ).status_code
                == 422
            )
        with running(home):
            assert client.get("me", headers=auth).json() == data["profile"]
            assert client.post("logout", json={}, headers=auth).status_code == 204
        with running(home):
            assert client.get("me", headers=auth).status_code == 401
            assert client.post("login", json=credentials()).status_code == 200
    print(
        "Three Hub starts and stops passed, with persistence, revocation and silent logs."
    )
