"""Synthetic accounts and disposable databases only."""

import pytest
from app.main import create_app
from app.security import HOST, ORIGINS
from fastapi.testclient import TestClient


def connect(directory):
    return TestClient(
        create_app(directory, start_model=False), base_url="http://" + HOST, headers={"Origin": ORIGINS[0]}
    )


@pytest.fixture
def client(tmp_path):
    with connect(tmp_path / "private") as client:
        yield client


def credentials(name="pupil", role="student"):
    return dict(username=name, password="test-only passphrase", role=role)


@pytest.fixture
def register(client):
    def create(name="pupil", role="student"):
        response = client.post(
            "/v1/register",
            json=dict(
                **credentials(name, role),
                consent=True,
                grade="7" if role == "student" else None,
            ),
        )
        assert response.status_code == 201, response.text
        return {"Authorization": "Bearer " + response.json()["token"]}

    return create
