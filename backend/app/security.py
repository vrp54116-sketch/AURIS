from collections import deque
from time import monotonic

from fastapi import Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

HOST = "127.0.0.1:48731"
ORIGINS = ["http://127.0.0.1:5173", "http://127.0.0.1:4173", "tauri://localhost"]
EXTENSION = "chrome-extension://njoigpbnempdikkbjkghnpmoegpffkcp"
WORKER = {"/v1/bridge/claim", "/v1/bridge/beat", "/v1/bridge/check", "/v1/bridge/event"}
LIMIT = 8192


def error(code, message):
    return JSONResponse({"detail": message}, status_code=code)


def install(app):
    # One loopback process, one client-address budget. Never trust forwarded IPs.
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
        if (
            headers.getlist("host") != [HOST]
            or (origin is not None and headers.getlist("origin") != [origin])
            or ((request.url.path in WORKER) != (origin == EXTENSION))
            or (origin is not None and origin not in (*ORIGINS, EXTENSION))
            or (
                not origin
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
        if request.url.query and path not in (
            "/v1/insights",
        ) and not (
            path.startswith("/v1/family/")
            and path.endswith("/summary")
            and request.method == "GET"
        ) and not (
            path == "/v1/stories/suggest"
            and request.method == "GET"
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
                    path in ("/v1/register", "/v1/login", "/v1/me")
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
        if (
            request.method in ("POST", "PUT")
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
