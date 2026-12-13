"""Foreground Hub with an owner-only local stop socket.

Listens on loopback only (127.0.0.1:48731) unless the user explicitly
opts in to the LAN listener (AURIS_LAN_ADDR=<private-ipv4>), in which
case a second TLS listener opens on that ONE address, port 48732, with
the per-install certificate. No 0.0.0.0 bind, no UPnP, no plaintext
LAN traffic. The LAN app shares the same store/inference as loopback.
"""

import argparse
import asyncio
import fcntl
import ipaddress
import os
import socket
import threading
from contextlib import closing, nullcontext

import uvicorn
from app.analysis import Analyzer
from app.lan import create_lan_app, ensure_certificate
from app.main import create_app
from app.store import HOME, Store
from app.stories import StoryEngine


class SecondaryServer(uvicorn.Server):
    # The loopback server owns process signals. Both listeners share one
    # event loop so the model HTTP client and inference tasks stay on it.
    def capture_signals(self):
        return nullcontext()


async def run_servers(servers):
    tasks = [asyncio.create_task(server.serve()) for server in servers]
    try:
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        for server in servers:
            server.should_exit = True
        await asyncio.gather(*tasks)


def _port_free(host: str, port: int) -> bool:
    with closing(socket.socket(socket.AF_INET, socket.SOCK_STREAM)) as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.settimeout(1.0)
        try:
            probe.bind((host, port))
            return True
        except OSError:
            return False


def serve():
    # Port-collision preflight: never half-start, never kill a stranger.
    if not _port_free("127.0.0.1", 48731):
        raise SystemExit(
            "Port 48731 is already in use. Another AURIS Hub may be running; "
            "stop it before starting a new one."
        )
    lan_addr_pre = os.environ.get("AURIS_LAN_ADDR", "").strip()
    if lan_addr_pre:
        try:
            addr = ipaddress.IPv4Address(lan_addr_pre)
        except ValueError:
            raise SystemExit("Expected a private IPv4 address.") from None
        if not any(addr in ipaddress.ip_network(net) for net in (
            "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"
        )):
            raise SystemExit("Expected a private IPv4 address.")
    if lan_addr_pre and not _port_free(lan_addr_pre, 48732):
        raise SystemExit(
            "Port 48732 is already in use on the LAN address. "
            "Stop the other listener before enabling LAN mode."
        )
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
        # Shared store/inference for both listeners (one process, one DB).
        inference = Analyzer()
        story_engine = StoryEngine()
        shared_store = Store(HOME)
        app = create_app(HOME, inference, start_model=True, story_engine=story_engine)
        app.state.store = shared_store
        app.state.inference = inference
        app.state.story_engine = story_engine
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

        servers = [server]
        lan_server = None
        lan_addr = os.environ.get("AURIS_LAN_ADDR", "").strip()
        if lan_addr:
            try:
                ip = ipaddress.ip_address(lan_addr)
            except ValueError:
                ip = None
            if ip is None or not ip.is_private or ip.is_loopback:
                raise SystemExit("AURIS_LAN_ADDR must be a private LAN address.")
            cert, key, _fps = ensure_certificate(HOME)
            lan_app = create_lan_app(shared_store, inference, story_engine)
            lan_server = SecondaryServer(
                uvicorn.Config(
                    lan_app,
                    host=str(ip),
                    port=48732,
                    ssl_certfile=str(cert),
                    ssl_keyfile=str(key),
                    proxy_headers=False,
                    access_log=False,
                    log_level="critical",
                    ws="none",
                    server_header=False,
                )
            )
            app.state.lan_enabled = True
            servers.append(lan_server)

        def stop():
            with control.accept()[0]:
                for srv in servers:
                    srv.should_exit = True

        threading.Thread(target=stop, daemon=True).start()
        try:
            asyncio.run(run_servers(servers))
            if not all(srv.started for srv in servers):
                raise SystemExit("Hub startup failed. Check storage and selected ports.")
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
