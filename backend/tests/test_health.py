from app.security import ORIGINS


def test_contract(client):
    for path in ("/health", "/v1/health"):
        assert client.get(path).json() == dict(
            status="ok", version="v1", service="auris-backend"
        )
    for path in ("me", "family", "events", "family/random/summary"):
        assert client.get("/v1/" + path).status_code == 401
    assert client.get("/docs").status_code == 404
    assert client.get("/health", headers={"Host": "other"}).status_code == 403
    for origin in ("null", "https://untrusted.example"):
        assert client.get("/health", headers={"Origin": origin}).status_code == 403
    assert client.post("/v1/login", content="{}").status_code == 415
    assert client.post("/v1/login", json={"data": "a" * 9000}).status_code == 413
    assert client.get("/health").headers["access-control-allow-origin"] == ORIGINS[0]
    for _ in range(18):
        assert client.post("/v1/login", json={}).status_code == 422
    assert client.post("/v1/login", json={}).status_code == 429


def test_runtime_discloses_only_service_state(client):
    r = client.get("/v1/runtime", headers={"Origin": "tauri://localhost"})
    assert r.headers["access-control-allow-origin"] == "tauri://localhost"
    assert r.json().keys() == {"service", "database", "schema", "model"}
    assert r.json()["database"] == "ready" and r.json()["schema"] == 10
    assert client.get("/v1/runtime", headers={"Origin": "https://untrusted.example"}).status_code == 403
