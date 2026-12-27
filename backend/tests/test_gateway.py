from tests.conftest import make_key, register

MODEL = "moonshotai/kimi-k3.1-pro"


def _key(client, email):
    auth = register(client, email)
    return auth, make_key(client, auth["access_token"])["api_key"]


def test_openai_chat_and_usage_recorded(client):
    auth, api_key = _key(client, "openai@example.com")
    response = client.post(
        "/v1/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={"model": MODEL, "messages": [{"role": "user", "content": "Hi"}], "temperature": 0.2},
    )
    assert response.status_code == 200, response.text
    assert response.json()["choices"][0]["message"]["content"] == "Hello from mock NVIDIA"
    summary = client.get("/api/dashboard/summary", headers={"Authorization": f"Bearer {auth['access_token']}"})
    assert summary.json()["total_requests"] >= 1
    assert summary.json()["total_tokens"] >= 18


def test_unknown_model_and_unverified_tools(client):
    _, api_key = _key(client, "models@example.com")
    headers = {"Authorization": f"Bearer {api_key}"}
    missing = client.post(
        "/v1/chat/completions", headers=headers,
        json={"model": "nope/missing", "messages": [{"role": "user", "content": "Hi"}]},
    )
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "model_not_found"
    unverified = client.post(
        "/v1/chat/completions", headers=headers,
        json={
            "model": "z-ai/glm-5.3-flash",
            "messages": [{"role": "user", "content": "Hi"}],
            "tools": [{"type": "function", "function": {"name": "x", "parameters": {"type": "object"}}}],
        },
    )
    assert unverified.status_code == 400
    assert unverified.json()["error"]["code"] == "tool_calling_not_verified"


def test_anthropic_translation_with_system_and_tools(client):
    _, api_key = _key(client, "anthropic@example.com")
    response = client.post(
        "/v1/messages",
        headers={"x-api-key": api_key, "anthropic-version": "2023-06-01"},
        json={
            "model": MODEL,
            "max_tokens": 256,
            "system": "Be concise.",
            "messages": [{"role": "user", "content": "Weather in Dhaka?"}],
            "tools": [{
                "name": "get_weather",
                "description": "Get weather",
                "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]},
            }],
            "tool_choice": {"type": "tool", "name": "get_weather"},
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["type"] == "message"
    assert body["stop_reason"] == "tool_use"
    assert body["content"][0]["type"] == "tool_use"
    assert body["content"][0]["input"] == {"city": "Dhaka"}
    assert body["usage"] == {"input_tokens": 11, "output_tokens": 7}


def test_anthropic_streaming_events(client):
    _, api_key = _key(client, "stream@example.com")
    with client.stream(
        "POST", "/v1/messages",
        headers={"x-api-key": api_key},
        json={"model": MODEL, "max_tokens": 256, "stream": True,
              "messages": [{"role": "user", "content": "Hi"}]},
    ) as response:
        text = "".join(response.iter_text())
    assert response.status_code == 200
    assert "event: message_start" in text
    assert "text_delta" in text
    assert "input_json_delta" in text
    assert "event: message_delta" in text
    assert "event: message_stop" in text
    assert "[DONE]" not in text


def test_openai_streaming_hides_usage_chunk_when_not_requested(client):
    _, api_key = _key(client, "openai-stream@example.com")
    with client.stream(
        "POST", "/v1/chat/completions",
        headers={"Authorization": f"Bearer {api_key}"},
        json={"model": MODEL, "stream": True, "messages": [{"role": "user", "content": "Hi"}]},
    ) as response:
        text = "".join(response.iter_text())
    assert "Hello" in text
    assert "total_tokens" not in text
    assert "data: [DONE]" in text


def test_provider_rate_limit_is_not_rotated_or_hidden(client):
    # Register the error model through admin sync path by using a catalog model
    # would hide the provider path; instead verify error mapping directly.
    from app.errors import GatewayError
    from app.services.provider import NvidiaProvider
    try:
        raise NvidiaProvider._provider_error(429, "{}")
    except GatewayError as exc:
        assert exc.code == "provider_rate_limited"
        assert "does not rotate" in exc.message
