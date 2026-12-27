import json
import os
from pathlib import Path

TEST_DB = Path("/tmp/milo-ai-gateway-tests.db")
if TEST_DB.exists():
    TEST_DB.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-bytes"
os.environ["NVIDIA_API_KEY"] = "test-provider-key"
os.environ["ENVIRONMENT"] = "test"

import httpx
import pytest
from fastapi.testclient import TestClient
from app.main import app


def provider_handler(request: httpx.Request) -> httpx.Response:
    path = request.url.path
    if path.endswith("/models"):
        return httpx.Response(
            200,
            json={
                "object": "list",
                "data": [
                    {
                        "id": "moonshotai/kimi-k3.1-pro",
                        "object": "model",
                        "owned_by": "moonshotai",
                        "context_window": 1048576,
                        "model_type": "vlm",
                        "supports_tools": True,
                    },
                    {"id": "example/plain-model", "object": "model", "owned_by": "example"},
                ],
            },
        )
    if path.endswith("/chat/completions"):
        payload = json.loads(request.content)
        if payload["model"] == "example/error-model":
            return httpx.Response(429, json={"error": {"message": "slow down", "code": "rate"}})
        if payload.get("stream"):
            chunks = [
                {"id": "chatcmpl-test", "object": "chat.completion.chunk", "model": payload["model"],
                 "choices": [{"index": 0, "delta": {"role": "assistant", "content": "Hello"}, "finish_reason": None}]},
                {"id": "chatcmpl-test", "object": "chat.completion.chunk", "model": payload["model"],
                 "choices": [{"index": 0, "delta": {"tool_calls": [{"index": 0, "id": "call_1", "type": "function", "function": {"name": "get_weather", "arguments": "{\"city\":"}}]}, "finish_reason": None}]},
                {"id": "chatcmpl-test", "object": "chat.completion.chunk", "model": payload["model"],
                 "choices": [{"index": 0, "delta": {"tool_calls": [{"index": 0, "function": {"arguments": "\"Dhaka\"}"}}]}, "finish_reason": "tool_calls"}]},
                {"id": "chatcmpl-test", "object": "chat.completion.chunk", "model": payload["model"],
                 "choices": [], "usage": {"prompt_tokens": 11, "completion_tokens": 7, "total_tokens": 18}},
            ]
            body = "".join(f"data: {json.dumps(chunk)}\n\n" for chunk in chunks) + "data: [DONE]\n\n"
            return httpx.Response(200, text=body, headers={"content-type": "text/event-stream"})
        message = {"role": "assistant", "content": "Hello from mock NVIDIA"}
        finish = "stop"
        if payload.get("tools"):
            message = {
                "role": "assistant",
                "content": None,
                "tool_calls": [{
                    "id": "call_1", "type": "function",
                    "function": {"name": "get_weather", "arguments": "{\"city\":\"Dhaka\"}"},
                }],
            }
            finish = "tool_calls"
        return httpx.Response(
            200,
            json={
                "id": "chatcmpl-test",
                "object": "chat.completion",
                "created": 1,
                "model": payload["model"],
                "choices": [{"index": 0, "message": message, "finish_reason": finish}],
                "usage": {"prompt_tokens": 11, "completion_tokens": 7, "total_tokens": 18},
                "_provider_payload": payload,
            },
        )
    return httpx.Response(404, json={"error": {"message": "not found"}})


@pytest.fixture(scope="session")
def client():
    app.state.provider_transport = httpx.MockTransport(provider_handler)
    with TestClient(app) as test_client:
        yield test_client


def register(client: TestClient, email: str):
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": "correct horse battery", "full_name": "Test User"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_key(client: TestClient, token: str, **kwargs):
    response = client.post(
        "/api/keys",
        headers={"Authorization": f"Bearer {token}"},
        json={"name": kwargs.pop("name", "test key"), **kwargs},
    )
    assert response.status_code == 201, response.text
    return response.json()
