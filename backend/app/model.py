"""Only the team's registered local manifest can receive a message."""

import asyncio
import hashlib
import os
import shutil
import sys
from pathlib import Path

import httpx

from .store import HOME

HOST = "http://127.0.0.1:11434"
MODEL = "auris-qwen"
MANIFEST = "d277a5c4ad0bc699d4c27341c7183ef86dccf5f83475924a13e70c08e8e40c3c"
FILE = "Qwen3-4B-Instruct-2507-Q4_K_M.gguf"
SHA = "8cdb57cbb880d313736a9bc4e3d3d2485f145b5e19cf33783746e753e82641fc"
SPEC = "be1f930749f84a65579656b9df2b84937e08fef81c2b5e99372826db68f65df8"
OPTIONS = {"num_ctx": 4096, "num_predict": 160, "temperature": 0}


class Unavailable(Exception):
    pass


class IncompleteResponse(Unavailable):
    pass


def discover():
    exe = Path(sys.executable).resolve().parent
    override = os.getenv("AURIS_MODEL_DIR")
    paths = [Path(override).expanduser()] if override else []
    paths += [
        exe / "models",
        Path(__file__).resolve().parents[2] / "models",
        exe.parent / "Resources/models",
        HOME.parent / "models",
    ]
    for folder in paths:
        weights, spec = folder / FILE, folder / "Modelfile"
        if not weights.is_file():
            continue
        if (
            weights.stat().st_size != 2497280448
            or not spec.is_file()
            or spec.stat().st_size != 92
            or hashlib.sha256(spec.read_bytes()).hexdigest() != SPEC
        ):
            raise Unavailable("Local weights or Modelfile failed verification.")
        digest = hashlib.sha256()
        with weights.open("rb") as source:
            while chunk := source.read(2**20):
                digest.update(chunk)
        if digest.hexdigest() != SHA:
            raise Unavailable("Local model digest mismatch.")
        return folder.resolve()
    raise Unavailable("Local model files not found.")


def binary():
    return shutil.which("ollama") or shutil.which(
        "ollama",
        path="/Applications/Ollama.app/Contents/Resources:/usr/local/bin:/opt/homebrew/bin",
    )


async def launch(*args, cwd=None):
    path = binary()
    if not path:
        raise Unavailable("Ollama installation not found.")
    null = asyncio.subprocess.DEVNULL
    return await asyncio.create_subprocess_exec(
        path,
        *args,
        cwd=cwd,
        stdin=null,
        stdout=null,
        stderr=null,
        env={
            **os.environ,
            "OLLAMA_HOST": HOST,
            "OLLAMA_NO_CLOUD": "1",
            "OLLAMA_DEBUG": "0",
            "OLLAMA_ORIGINS": "",
        },
    )


class Runtime:
    def __init__(self):
        self.client = httpx.AsyncClient(base_url=HOST, trust_env=False, timeout=30)
        self.state = "checking"
        self.reason = self.version = ""
        self.startup = self.server = self.job = None
        self.owner = None

    async def api(self, path, payload=None, timeout=None):
        method = "GET" if payload is None else "POST"
        response = await self.client.request(method, "/api/" + path, json=payload, timeout=timeout)
        response.raise_for_status()
        return response.json()

    async def registered(self, endpoint="tags"):
        for entry in (await self.api(endpoint))["models"]:
            if entry["name"] == MODEL + ":latest":
                if entry["digest"] != MANIFEST:
                    raise Unavailable(
                        "Unexpected auris-qwen digest. Check the local registration."
                    )
                return True
        return False

    async def prepare(self):
        try:
            self.version = (await self.api("version"))["version"]
        except httpx.ConnectError:
            self.state = "starting"
            if not self.server or self.server.returncode is not None:
                self.server = await launch("serve")
            for delay in (0.25, 0.5, 1, 2, 3):
                await asyncio.sleep(delay)
                try:
                    self.version = (await self.api("version"))["version"]
                    break
                except httpx.ConnectError:
                    continue
            else:
                raise Unavailable("Ollama is not running. Check the installation.")
        if not await self.registered():
            self.state = "verifying"
            folder = await asyncio.to_thread(discover)
            self.state = "registering"
            proc = await launch("create", MODEL, "-f", "Modelfile", cwd=folder)
            try:
                code = await proc.wait()
            finally:
                if proc.returncode is None:
                    proc.kill()
                    await proc.wait()
            if code or not await self.registered():
                raise Unavailable("Local model registration failed.")
        self.state = "loading"
        await self.chat([])
        if not await self.registered("ps"):
            raise Unavailable("Model did not load.")
        self.state = "ready"

    async def chat(self, messages, schema=None, options=None, timeout=None):
        opts = dict(OPTIONS)
        if options:
            opts.update(options)
        data = {
            "model": MODEL,
            "stream": False,
            "think": False,
            "keep_alive": "10m",
            "options": opts,
            "messages": messages,
        }
        if schema:
            data["format"] = schema
        reply = await self.api("chat", data, timeout=timeout)
        if reply.get("done") is not True or reply.get("done_reason") == "length":
            raise IncompleteResponse("Incomplete model response.")
        return reply

    def retry(self):
        if (self.startup and not self.startup.done()) or (
            self.job and not self.job.done()
        ):
            return
        self.state, self.reason = "checking", ""
        self.startup = asyncio.create_task(self.boot())

    async def boot(self):
        try:
            await asyncio.wait_for(self.prepare(), 120)
        except Unavailable as exc:
            self.state, self.reason = "error", str(exc)
        except (asyncio.TimeoutError, httpx.TimeoutException):
            self.state, self.reason = "timeout", "Model startup timed out."
        except Exception:  # noqa: BLE001 - keep daemon failures private and the Hub available
            self.state, self.reason = "offline", "Could not initialise local Ollama."

    async def status(self):
        if self.state == "ready":
            try:
                if not await asyncio.wait_for(self.registered("ps"), 2):
                    self.retry()
            except Exception:  # noqa: BLE001 - keep daemon failures private and the Hub available
                self.state, self.reason = "offline", "Cannot verify the loaded model."
        return {"state": self.state, "reason": self.reason, "version": self.version}

    async def close(self):
        for task in (self.job, self.startup):
            if task:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
        await self.client.aclose()
        if self.server and self.server.returncode is None:
            self.server.terminate()
            await self.server.wait()
