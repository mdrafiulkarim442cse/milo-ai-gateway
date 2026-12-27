# OpenCode with MILO

OpenCode connects through its OpenAI-compatible AI SDK provider package.
The configuration below uses the OpenCode v1 custom-provider schema
(`provider`, `npm`, `options`). Run `opencode --version` first; if your major
version uses a different schema, follow that version's provider docs and keep
the same base URL, key variable, and model ID.

## Configuration

Global config: `~/.config/opencode/opencode.json`
Project config: `opencode.json` in the repository root.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "milo": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "MILO AI Gateway",
      "options": {
        "baseURL": "https://your-milo-backend.example.com/v1",
        "apiKey": "{env:MILO_API_KEY}"
      },
      "models": {
        "moonshotai/kimi-k3.1-pro": {
          "name": "Kimi K3.1 Pro via MILO"
        }
      }
    }
  },
  "model": "milo/moonshotai/kimi-k3.1-pro"
}
```

Notes:

- The model reference is `provider/model-id`. MILO model IDs already contain a
  slash, so `milo/moonshotai/kimi-k3.1-pro` is correct.
- `{env:MILO_API_KEY}` keeps the secret out of the config file.
- Add `limit.context` / `limit.output` only with real numbers from the MILO
  catalog; do not guess.

## Run

```bash
export MILO_API_KEY="YOUR_MILO_API_KEY"
opencode
```

Windows PowerShell:

```powershell
$env:MILO_API_KEY = "YOUR_MILO_API_KEY"
opencode
```

## Troubleshooting

- Provider missing: validate JSON and confirm the file location.
- 401: `MILO_API_KEY` is unset in the shell that launched OpenCode.
- 404: model ID does not match the active MILO catalog exactly.
- Tool errors: select a tool-verified model.
