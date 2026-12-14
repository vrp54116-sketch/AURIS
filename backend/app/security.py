import sys
from collections import deque
from time import monotonic

from fastapi import Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

HOST = "127.0.0.1:48731"
ORIGINS = ["tauri://localhost"]
if not getattr(sys, "frozen", False):
    ORIGINS = ["http://127.0.0.1:5173", "http://127.0.0.1:4173", *ORIGINS]
EXTENSION = "chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp"
WORKER = {"/v1/bridge/readiness", "/v1/bridge/claim", "/v1/bridge/beat", "/v1/bridge/check", "/v1/bridge/event"}
# LAN pairing (Stage 11): bearer-less phone endpoints. The loopback app
# carries CORS Origin header(s); a native phone client sends none, so
# guard() accepts origin-less requests only on the loopback listener and
# only for these pinned paths. The LAN listener enforces its allowlist
# (see lan.py) before a request reaches the shared guards.
LAN_BEARERLESS = {
    "/v1/lan/pair/claim",
    "/v1/lan/pair/confirm",
    "/v1/lan/login",
    "/v1/lan/me",
}
LIMIT = 8192


def error(code, message):
    return JSONResponse({"detail": message}, status_code=code)


def install(app, *, lan_mode=False):
    # One loopback process, one client-address budget. Never trust forwarded IPs.
    # lan_mode=True (opted-in LAN listener) relaxes the Host pin to the
    # paired host and origin pinning; path allowlists are enforced in
    # lan.py before this guard runs. Loopback-only apps keep the old pins.
    budgets = {"all": deque(), "credentials": deque(), "codes": deque()}

    def limited(bucket, maximum):
        now = monotonic()
        queue = budgets[bucket]
        while queue and queue[0] <= now - 60:
            queue.popleft()
        if len(queue) >= maximum:
            return True
        queue.append(now)
        return False

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[*ORIGINS, EXTENSION],
        allow_methods=["GET", "POST", "DELETE", "PUT"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    )

    @app.middleware("http")
    async def guard(request: Request, call_next):
        headers = request.headers
        origin = headers.get("origin")
        path = request.url.path
        if lan_mode:
            # LAN listener: Host must be the paired server name; browsers
            # are rejected here (extension/loopback origins belong to the
            # Mac listener). Phone requests carry no Origin header.
            if (
                headers.getlist("host") != ["auris.local:48732"]
                or origin is not None
                or path in WORKER
            ):
                return error(403, "Untrusted request.")
        elif (
            headers.getlist("host") != [HOST]
            or (origin is not None and headers.getlist("origin") != [origin])
            or ((path in WORKER) != (origin == EXTENSION))
            or (origin is not None and origin not in (*ORIGINS, EXTENSION))
            or (
                not origin
                and path not in LAN_BEARERLESS
                and "sec-fetch-site" in headers
                and headers["sec-fetch-site"] == "cross-site"
            )
        ):
            return error(403, "Untrusted request.")

        def reject(status, message):
            response = error(status, message)
            if origin in (*ORIGINS, EXTENSION):
                response.headers["Access-Control-Allow-Origin"] = origin
                response.headers["Vary"] = "Origin"
            return response

        # Query parameters are allowed only on the Stage 09 summary GETs,
        # whose values are validated dates/granularity/timezone by the
        # InsightsQuery contract. Everywhere else they stay rejected, and
        # array-style duplicate parameters are never accepted.
        path = request.url.path
        # LAN / handset pairing endpoints never carry query strings.
        if request.url.query and path not in (
            "/v1/insights",
        ) and not lan_mode and not (
            path.startswith("/v1/family/")
            and path.endswith("/summary")
            and request.method in ("GET", "OPTIONS")
        ) and not (
            path == "/v1/stories/suggest"
            and request.method in ("GET", "OPTIONS")
        ):
            return reject(400, "Invalid request.")
        if lan_mode and request.url.query and not (
            (path == "/v1/insights" and request.method in ("GET", "OPTIONS"))
            or (path == "/v1/stories/suggest" and request.method in ("GET", "OPTIONS"))
            or (
                path.startswith("/v1/family/")
                and path.endswith("/summary")
                and request.method in ("GET", "OPTIONS")
            )
        ):
            return reject(400, "Invalid request.")
        if len(request.query_params.getlist("start")) > 1 or len(
            request.query_params.getlist("end")
        ) > 1 or len(request.query_params.getlist("granularity")) > 1 or len(
            request.query_params.getlist("timezone")
        ) > 1:
            return reject(400, "Invalid request.")
        if len(headers.getlist("authorization")) > 1:
            return reject(400, "Invalid request.")
        path = request.url.path
        if limited("all", 240) or (
            request.method != "OPTIONS"
            and (
                (
                    path in ("/v1/register", "/v1/login", "/v1/me", "/v1/lan/login", "/v1/lan/pair/claim")
                    and request.method != "GET"
                    and limited("credentials", 20)
                )
                or (
                    path in ("/v1/claim", "/v1/bridge/claim", "/v1/bridge/code")
                    and limited("codes", 15)
                )
            )
        ):
            return reject(429, "Too many requests. Wait a minute.")
        if "content-encoding" in headers:
            return reject(415, "Encoded bodies are unsupported.")
        # Bodyless DELETEs (events bulk, family/story revocation, device
        # revoke) carry no Content-Type; a DELETE that does send a body
        # (account deletion with password) must send JSON.
        delete_body = (
            request.method == "DELETE"
            and request.headers.get("content-length", "0") not in ("", "0")
        )
        if (
            (request.method in ("POST", "PUT") or delete_body)
            and headers.get("content-type", "").split(";")[0] != "application/json"
        ):
            return reject(415, "JSON required.")
        length = headers.get("content-length", "0")
        story_limit = path.startswith("/v1/stories") and request.method == "POST"
        cap = 49152 if story_limit else LIMIT
        if not length.isdigit() or len(length) > 6 or int(length) > cap:
            return reject(413, "Request too large.")
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > cap:
                return reject(413, "Request too large.")
            data.extend(chunk)
        request._body = bytes(data)
        try:
            response = await call_next(request)
        except Exception:  # noqa: BLE001 - never serialize or log request data
            return reject(500, "Hub request failed.")
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
