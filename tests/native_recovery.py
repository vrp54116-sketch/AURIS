"""Run with backend/.venv/bin/python and an isolated smoke-vault .app path."""
import os
import plistlib
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx


def wait(check, timeout=30):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        try:
            result = check()
            if result:
                return result
        except httpx.TransportError:
            pass
        time.sleep(0.15)
    raise TimeoutError("Packaged recovery condition not met")


def stop(control):
    with socket.socket(socket.AF_UNIX) as client:
        client.connect(str(control))


def available():
    with socket.socket() as probe:
        return probe.connect_ex(("127.0.0.1", 48731)) != 0


def exercise(bundle, home, client):
    contents = bundle / "Contents"
    assert plistlib.loads((contents / "Info.plist").read_bytes())["CFBundleIdentifier"] == "in.auris.app.smoke"
    exe = contents / "MacOS/auris-app"
    assert os.access(exe.with_name("auris-hub"), os.X_OK)
    data = home / "Library/Application Support/AURIS/Hub"
    control = data / "control.sock"
    env = dict(HOME=str(home), PATH="/usr/bin:/bin:/usr/sbin:/sbin",
               OLLAMA_MODELS=str(Path.home() / ".ollama/models"), OLLAMA_NO_CLOUD="1")
    credentials = dict(username="synthetic_2", password=secrets.token_hex(20), role="student")
    auth = {}
    for launch in range(2):
        assert available()
        proc = subprocess.Popen([exe], env=env, cwd=home, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL)
        try:
            def ready():
                assert proc.poll() is None
                return control.exists() and client.get("runtime").raise_for_status().json()
            runtime = wait(ready)
            assert runtime["database"] == "ready" and runtime["schema"] == 10
            print("Packaged launch", launch + 1, runtime, flush=True)
            assert client.get("runtime", headers={"Origin": "http://127.0.0.1:5173"}).status_code == 403
            preflight = client.options("register", headers={
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            })
            assert preflight.headers["access-control-allow-origin"] == "tauri://localhost"
            if launch == 0:
                assert runtime["model"] != "ready"
                result = client.post("register", json=dict(credentials, grade="7", consent=True))
                auth["Authorization"] = "Bearer " + result.raise_for_status().json()["token"]
                print("Registered during startup, model now", ready()["model"], flush=True)
                assert client.get("me", headers=auth).json()["role"] == "student"
                assert client.post("logout", json={}, headers=auth).status_code == 204
                assert client.get("me", headers=auth).status_code == 401
                result = client.post("login", json=credentials).raise_for_status()
                auth["Authorization"] = "Bearer " + result.json()["token"]
                assert client.post("login", json=dict(credentials, role="parent")).status_code == 401
                wait(lambda: client.get("model", headers=auth).json()["state"] == "ready", 100)
                answer = client.post("analyze", headers=auth, json=dict(
                    text="Nobody wants you around here, loser.", direction="outgoing", consent=True))
                print("Local inference", answer.raise_for_status().json()["category"], flush=True)
                # Exit the managed backend independently of its shell.
                old = control.stat().st_ino
                stop(control)
                wait(lambda: control.exists() and control.stat().st_ino != old and ready())
                print("Supervisor recovered independently stopped Hub", flush=True)
            assert client.get("me", headers=auth).raise_for_status().json()["role"] == "student"
            print("Session and profile restored", flush=True)
        finally:
            proc.terminate()
            proc.wait(10)
            if control.exists():
                try:
                    stop(control)
                except ConnectionRefusedError:
                    pass
            wait(available)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(dir="/tmp") as tmp, httpx.Client(
        base_url="http://127.0.0.1:48731/v1/", headers={"Origin": "tauri://localhost"},
        trust_env=False, timeout=60
    ) as client:
        exercise(Path(sys.argv[1]).resolve(), Path(tmp), client)
