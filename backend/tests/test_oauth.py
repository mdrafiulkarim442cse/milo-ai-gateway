"""Social-login OAuth tests with mocked provider token/userinfo endpoints."""
from urllib.parse import parse_qs, urlparse

import httpx
import pytest

from app.config import get_settings
from app.main import app

settings = get_settings()


def google_handler(request: httpx.Request) -> httpx.Response:
    if request.url.host == "oauth2.googleapis.com":
        assert b"code_verifier=" in request.content  # PKCE is sent
        return httpx.Response(200, json={"access_token": "mock-google-token", "token_type": "Bearer"})
    if request.url.host == "openidconnect.googleapis.com":
        assert request.headers["Authorization"] == "Bearer mock-google-token"
        return httpx.Response(
            200,
            json={
                "sub": "google-sub-123",
                "email": "Social.User@example.com",
                "email_verified": True,
                "name": "Social User",
            },
        )
    return httpx.Response(404, json={"error": "unexpected host"})


@pytest.fixture()
def google_configured(monkeypatch):
    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "test-google-client-secret")
    app.state.oauth_transport = httpx.MockTransport(google_handler)
    yield
    app.state.oauth_transport = None


def test_providers_endpoint_reports_configuration(client, google_configured):
    response = client.get("/api/auth/oauth/providers")
    assert response.status_code == 200
    providers = response.json()["providers"]
    assert providers["google"] is True
    assert providers["facebook"] is False
    assert providers["instagram"] is False
    assert providers["x"] is False


def test_unconfigured_provider_fails_gracefully(client):
    response = client.get("/api/auth/oauth/facebook/start", follow_redirects=False)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "oauth_provider_not_configured"


def test_google_flow_creates_user_and_sets_cookie(client, google_configured):
    start = client.get("/api/auth/oauth/google/start", follow_redirects=False)
    assert start.status_code == 302
    location = start.headers["location"]
    assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    params = parse_qs(urlparse(location).query)
    assert params["code_challenge_method"] == ["S256"]
    state = params["state"][0]

    callback = client.get(
        "/api/auth/oauth/google/callback",
        params={"code": "mock-auth-code", "state": state},
        follow_redirects=False,
    )
    assert callback.status_code == 302
    location = callback.headers["location"]
    assert location.startswith(f"{settings.frontend_url}/auth/callback?code=")
    code = parse_qs(urlparse(location).query)["code"][0]

    exchange = client.post("/api/auth/oauth/exchange", json={"code": code})
    assert exchange.status_code == 200
    assert "milo_access_token=" in exchange.headers.get("set-cookie", "")

    replay = client.post("/api/auth/oauth/exchange", json={"code": code})
    assert replay.status_code == 401

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "social.user@example.com"
    assert me.json()["full_name"] == "Social User"


def test_state_mismatch_is_rejected(client, google_configured):
    start = client.get("/api/auth/oauth/google/start", follow_redirects=False)
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

    # A Google-issued state must not be accepted by another provider,
    # and a tampered state must not be accepted at all.
    wrong_provider = client.get(
        "/api/auth/oauth/x/callback",
        params={"code": "mock-auth-code", "state": state},
        follow_redirects=False,
    )
    assert wrong_provider.status_code == 302
    assert "/login?error=" in wrong_provider.headers["location"]

    tampered = client.get(
        "/api/auth/oauth/google/callback",
        params={"code": "mock-auth-code", "state": state + "tampered"},
        follow_redirects=False,
    )
    assert tampered.status_code == 302
    assert "/login?error=" in tampered.headers["location"]
