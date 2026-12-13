from fastapi.testclient import TestClient

from app.config import settings
from app.db.database import get_db
from app.main import app


def _client(db_session=None):
    return TestClient(app)


def test_health_is_public(monkeypatch):
    monkeypatch.setattr(settings, "local_client_hosts", "127.0.0.1")
    r = _client().get("/health")
    assert r.status_code == 200


def test_remote_client_rejected_when_token_not_configured(monkeypatch):
    monkeypatch.setattr(settings, "api_token", "")
    monkeypatch.setattr(settings, "local_client_hosts", "127.0.0.1")
    r = _client().get("/api/documents")
    assert r.status_code == 503


def test_token_required_when_configured(monkeypatch):
    monkeypatch.setattr(settings, "api_token", "s3cret-token")
    c = _client()
    assert c.get("/api/documents").status_code == 401
    assert c.get("/api/documents", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert c.delete("/api/reset").status_code == 401


def test_valid_token_passes(monkeypatch):
    monkeypatch.setattr(settings, "api_token", "s3cret-token")

    def fake_db():
        yield None

    app.dependency_overrides[get_db] = fake_db
    try:
        r = _client().get("/api/assets/figures/missing.png")
        # Figures are public static files: no auth error, just not found.
        assert r.status_code == 404
        monkeypatch.setattr(settings, "allow_reset", False)
        r = _client().delete("/api/reset", headers={"Authorization": "Bearer s3cret-token"})
        assert r.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_reset_disabled_by_default(monkeypatch):
    monkeypatch.setattr(settings, "allow_reset", False)

    def fake_db():
        yield None

    app.dependency_overrides[get_db] = fake_db
    try:
        r = _client().delete("/api/reset")
        assert r.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_cors_preflight_not_blocked(monkeypatch):
    monkeypatch.setattr(settings, "api_token", "s3cret-token")
    r = _client().options(
        "/api/documents",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )
    assert r.status_code == 200
