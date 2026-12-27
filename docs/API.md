# MILO API Reference

## Authentication

Gateway endpoints accept a MILO API key:

```http
Authorization: Bearer milo_live_...
```

or:

```http
x-api-key: milo_live_...
```

Dashboard endpoints use the HTTP-only session cookie set at login, or the
returned bearer JWT.

## OpenAI-compatible

### List models

```bash
curl $MILO_URL/v1/models -H "Authorization: Bearer $MILO_API_KEY"
```

### Chat completions

`POST /v1/chat/completions`

Supported fields include `model`, `messages`, `stream`, `temperature`,
`top_p`, `max_tokens`, `max_completion_tokens`, `tools`, `tool_choice`,
`stop`, penalties, `seed`, `response_format`, and `stream_options`.

Streaming returns OpenAI-style SSE chunks ending in `data: [DONE]`.

Python:

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="YOUR_MILO_API_KEY")
response = client.chat.completions.create(
    model="moonshotai/kimi-k3.1-pro",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)
```

JavaScript:

```js
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://localhost:8000/v1",
  apiKey: process.env.MILO_API_KEY,
});
const response = await client.chat.completions.create({
  model: "moonshotai/kimi-k3.1-pro",
  messages: [{ role: "user", content: "Hello" }],
});
console.log(response.choices[0].message.content);
```

## Anthropic-compatible

### Messages

`POST /v1/messages`

```bash
curl $MILO_URL/v1/messages \
  -H "x-api-key: $MILO_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "moonshotai/kimi-k3.1-pro",
    "max_tokens": 1024,
    "system": "Be concise.",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

Translation covers system text, user/assistant messages, text blocks, base64
and URL images, custom tools, `tool_use`, `tool_result`, tool choice, stop
sequences, usage, and streaming events:

`message_start` → content block start/delta/stop → `message_delta` →
`message_stop`.

Anthropic server tools are not available through the NVIDIA adapter and are
rejected explicitly.

### Count tokens

`POST /v1/messages/count_tokens` returns a rough pre-flight estimate. NVIDIA
does not expose Anthropic token counting through this adapter, so the estimate
must not be used for billing.

## Dashboard API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET /api/models`
- `GET|POST /api/keys`
- `DELETE /api/keys/{id}` (revoke)
- `GET /api/dashboard/summary`
- `GET /api/usage?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD&model=...`
- Admin: `/api/admin/overview`, `/users`, `/models`, `/models/sync`,
  `/provider`, `/requests`, `/health`

Interactive OpenAPI docs are served at `/docs` by FastAPI.

## Errors

OpenAI-style:

```json
{"error": {"message": "...", "type": "invalid_request_error", "param": null, "code": "model_not_found"}}
```

Anthropic-style:

```json
{"type": "error", "error": {"type": "not_found_error", "message": "..."}}
```

Common codes: `invalid_api_key`, `revoked_api_key`, `expired_api_key`,
`model_not_found`, `model_not_allowed`, `tool_calling_not_verified`,
`vision_not_verified`, `provider_not_configured`,
`provider_authentication_error`, `provider_rate_limited`,
`provider_timeout`, `rate_limit_exceeded`.


## Providers

Models route to their own provider only — no key rotation or cross-provider
fallback. Configure keys in the backend environment:

| Provider | Env var | Base URL |
| --- | --- | --- |
| NVIDIA NIM | `NVIDIA_API_KEY` | `https://integrate.api.nvidia.com/v1` |
| OpenRouter | `OPENROUTER_API_KEY` | `https://openrouter.ai/api/v1` |
| Google AI Studio | `GOOGLE_AI_API_KEY` | `https://generativelanguage.googleapis.com/v1beta/openai` |

Seeded extra models: OpenRouter free (`z-ai/glm-4.5-air:free`,
`deepseek/deepseek-chat-v3-0324:free`, `qwen/qwen3-coder:free`) and Google
(`gemini-3.8-flash`, `gemini-3.5-flash-lite`). Capabilities are unknown until
verified (tool calling is rejected until then). If a provider key is missing,
requests to its models return `503 provider_not_configured` naming the env
var. Claude aliases: `claude-sonnet-5-glm`, `claude-sonnet-5-gemini`.
