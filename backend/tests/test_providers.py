from app.config import get_settings
from conftest import PROVIDER_REQUESTS
from tests.conftest import make_key, register

settings = get_settings()


def _key(client, email):
    auth = register(client, email)
    return make_key(client, auth["access_token"])["api_key"]


def _chat(client, api_key, model):
    return client.post(
        "/v1/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={"model": model, "messages": [{"role": "user", "content": "Hi"}]},
    )


def test_catalog_lists_new_providers(client):
    models = {m["model_id"]: m for m in client.get("/api/models").json()}
    assert models["z-ai/glm-4.5-air:free"]["provider"] == "openrouter"
    assert models["gemini-3.8-flash"]["provider"] == "google"
    assert models["qwen/qwen4-35b-a3b"]["provider"] == "nvidia"


def test_missing_provider_key_is_clear_503(client):
    api_key = _key(client, "missing-key@example.com")
    for model, env_var in [("z-ai/glm-4.5-air:free", "OPENROUTER_API_KEY"),
                           ("gemini-3.8-flash", "GOOGLE_AI_API_KEY")]:
        response = _chat(client, api_key, model)
        assert response.status_code == 503, response.text
        assert response.json()["error"]["code"] == "provider_not_configured"
        assert env_var in response.json()["error"]["message"]


def test_provider_routing_uses_own_base_url_and_key(client):
    api_key = _key(client, "routing@example.com")
    settings.openrouter_api_key = "test-openrouter-key"
    settings.google_ai_api_key = "test-google-key"
    try:
        PROVIDER_REQUESTS.clear()
        assert _chat(client, api_key, "claude-sonnet-5-glm").status_code == 200
        assert _chat(client, api_key, "claude-sonnet-5-gemini").status_code == 200
        assert _chat(client, api_key, "poolside/laguna-xs-2.1").status_code == 200
    finally:
        settings.openrouter_api_key = None
        settings.google_ai_api_key = None
    by_model = {r["model"]: r for r in PROVIDER_REQUESTS}
    assert by_model["z-ai/glm-4.5-air:free"]["host"] == "openrouter.ai"
    assert by_model["z-ai/glm-4.5-air:free"]["authorization"] == "Bearer test-openrouter-key"
    assert by_model["gemini-3.8-flash"]["host"] == "generativelanguage.googleapis.com"
    assert by_model["gemini-3.8-flash"]["authorization"] == "Bearer test-google-key"
    assert by_model["poolside/laguna-xs-2.1"]["host"] == "integrate.api.nvidia.com"
    assert by_model["poolside/laguna-xs-2.1"]["authorization"] == "Bearer test-provider-key"
