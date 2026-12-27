# Claude Code with MILO

Claude Code speaks the Anthropic Messages API. MILO translates that format to
NVIDIA's OpenAI-compatible chat API and translates responses and streaming
tool events back.

Important:

- `ANTHROPIC_BASE_URL` is the gateway root, **without** `/v1`.
- Use a MILO key, never the NVIDIA key.
- Pick a model whose MILO catalog entry says tool calling is supported.
- NVIDIA-hosted models are not Anthropic Claude models.

## Linux / macOS

```bash
export ANTHROPIC_BASE_URL="https://your-milo-backend.example.com"
export ANTHROPIC_API_KEY="YOUR_MILO_API_KEY"
export ANTHROPIC_MODEL="moonshotai/kimi-k3.1-pro"
claude
```

## Windows PowerShell

```powershell
$env:ANTHROPIC_BASE_URL = "https://your-milo-backend.example.com"
$env:ANTHROPIC_API_KEY = "YOUR_MILO_API_KEY"
$env:ANTHROPIC_MODEL = "moonshotai/kimi-k3.1-pro"
claude
```

For local development, use `http://localhost:8000` as the base URL.

## Verify before launching Claude Code

```bash
curl https://your-milo-backend.example.com/v1/messages \
  -H "x-api-key: $MILO_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{"model":"moonshotai/kimi-k3.1-pro","max_tokens":64,"messages":[{"role":"user","content":"Say OK"}]}'
```

## Troubleshooting

- **401** — wrong/revoked MILO key, or both `ANTHROPIC_API_KEY` and
  `ANTHROPIC_AUTH_TOKEN` are set. Use one credential variable.
- **404 model_not_found** — sync the catalog and copy the exact model ID.
- **tool_calling_not_verified** — choose a tool-verified model, or verify the
  model yourself and update it in Admin.
- **Stream ends early on serverless** — move the backend to a dedicated host;
  see DEPLOYMENT.md.
- **Weak tool behaviour** — that is a model capability issue, not a wire-format
  issue. Try another tool-verified model.
