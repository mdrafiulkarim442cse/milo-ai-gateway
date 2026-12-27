from tests.conftest import make_key, register


def test_first_user_is_admin_and_key_is_shown_once(client):
    auth = register(client, "admin@example.com")
    assert auth["user"]["role"] == "admin"
    key = make_key(client, auth["access_token"])
    assert key["api_key"].startswith("milo_live_")
    listed = client.get("/api/keys", headers={"Authorization": f"Bearer {auth['access_token']}"})
    assert listed.status_code == 200
    assert "api_key" not in listed.json()[0]
    assert "key_hash" not in listed.json()[0]


def test_login_logout_revokes_session(client):
    register(client, "login@example.com")
    login = client.post("/api/auth/login", json={"email": "login@example.com", "password": "correct horse battery"})
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_invalid_and_revoked_api_keys(client):
    auth = register(client, "revoke@example.com")
    key = make_key(client, auth["access_token"])
    bad = client.get("/v1/models", headers={"Authorization": "Bearer milo_live_wrong"})
    assert bad.status_code == 401
    assert bad.json()["error"]["code"] == "invalid_api_key"
    revoked = client.delete(f"/api/keys/{key['id']}", headers={"Authorization": f"Bearer {auth['access_token']}"})
    assert revoked.status_code == 200
    after = client.get("/v1/models", headers={"Authorization": f"Bearer {key['api_key']}"})
    assert after.status_code == 401
    assert after.json()["error"]["code"] == "revoked_api_key"


def test_rate_limit(client):
    auth = register(client, "rate@example.com")
    key = make_key(client, auth["access_token"], rate_limit_per_minute=2)
    headers = {"Authorization": f"Bearer {key['api_key']}"}
    assert client.get("/v1/models", headers=headers).status_code == 200
    assert client.get("/v1/models", headers=headers).status_code == 200
    limited = client.get("/v1/models", headers=headers)
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "rate_limit_exceeded"


def test_admin_endpoint_requires_admin(client):
    auth = register(client, "regular@example.com")
    response = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {auth['access_token']}"})
    assert response.status_code == 403
