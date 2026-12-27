# MILO AI Gateway

**One API. Multiple Models. One Gateway.**

MILO AI Gateway is a full-stack, modular AI API gateway. It connects NVIDIA NIM
models from NVIDIA API Catalog to applications and AI coding tools through:

- OpenAI-compatible `POST /v1/chat/completions`
- Anthropic-compatible `POST /v1/messages`
- `GET /v1/models`
- Claude Code configuration
- OpenCode custom-provider configuration
- User accounts, hashed MILO API keys, usage analytics, model registry, and admin tools

This is a personal development / open-source learning project. A public service
would need its own provider licensing, terms, abuse controls, billing, privacy
policy, and legal review.

> NVIDIA-hosted models are not Anthropic Claude models. Anthropic compatibility
> here means wire-format translation; model quality and tool behaviour depend on
> the NVIDIA model selected.

## Architecture

```text
Claude Code / OpenCode / apps
            |
            | MILO API key
            v
FastAPI gateway  ---- PostgreSQL (users, keys, models, usage)
            |
            | NVIDIA_API_KEY (backend only)
            v
NVIDIA API Catalog / NIM
https://integrate.api.nvidia.com/v1

Next.js dashboard ---- FastAPI /api/*
```

- `frontend/` — Next.js, TypeScript, Tailwind CSS, shadcn/ui-style components, Lucide
- `backend/` — FastAPI, Pydantic, HTTPX, SQLAlchemy, Alembic
- `docs/` — API, Claude Code, OpenCode, deployment, architecture, security

## Quick start with Docker

```bash
cp .env.example .env
# Edit .env: set SECRET_KEY and NVIDIA_API_KEY
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- API docs: http://localhost:8000/docs
- Health: http://localhost:8000/health

The first registered account becomes admin by default. After creating it, set
`ALLOW_FIRST_USER_ADMIN=false` for any shared deployment.

## Local development without Docker

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env             # edit SECRET_KEY, DATABASE_URL, NVIDIA_API_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

SQLite works for local development:

```env
DATABASE_URL=sqlite:///./milo.db
```

PostgreSQL is required when `ENVIRONMENT=production`.

### Frontend

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000, register, create a MILO API key, then sign in as
admin and use **Admin → Sync NVIDIA models** to refresh the registry.

## First API call

```bash
export MILO_API_KEY="milo_live_..."

curl http://localhost:8000/v1/chat/completions \
  -H "Authorization: Bearer $MILO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "moonshotai/kimi-k3.1-pro",
    "messages": [{"role": "user", "content": "Hello from MILO"}]
  }'
```

Always confirm the model ID in the live catalog; NVIDIA's list changes.

## Claude Code

```bash
export ANTHROPIC_BASE_URL="http://localhost:8000"
export ANTHROPIC_API_KEY="YOUR_MILO_API_KEY"
export ANTHROPIC_MODEL="moonshotai/kimi-k3.1-pro"
claude
```

Do not append `/v1` to `ANTHROPIC_BASE_URL`. Use a model whose catalog entry
verifies tool calling. Full Windows and troubleshooting instructions:
[docs/CLAUDE_CODE.md](docs/CLAUDE_CODE.md).

## OpenCode

See [docs/OPENCODE.md](docs/OPENCODE.md) for the complete `opencode.json`
custom-provider configuration.

## Model capabilities: unknown means unknown

The registry stores nullable capability fields:

- `true` — provider stated it, or an admin verified it
- `false` — verified unsupported
- `null` — unknown / not verified

MILO does not invent context lengths or tool/vision support. Tool calls and
image inputs are rejected for unverified models unless an admin explicitly
enables the corresponding `ALLOW_UNVERIFIED_*` setting after testing.

## Security notes

- NVIDIA credentials stay in backend environment variables.
- MILO API keys are shown once and stored as HMAC-SHA256 hashes.
- Passwords use PBKDF2-HMAC-SHA256 with per-user salts.
- Sessions use signed JWTs in HTTP-only cookies; logout revokes prior sessions.
- Logs contain method, path, status, and latency — never prompts or secrets.
- Rate limiting is per-process. Use Redis or a gateway rate limiter before
  running multiple backend replicas.
- MILO never rotates NVIDIA accounts or keys to bypass quotas.

## Tests

```bash
cd backend
pytest -q
```

Tests use mocked NVIDIA responses and need no paid key. Live integration test:

```bash
RUN_NVIDIA_INTEGRATION=1 NVIDIA_API_KEY=... pytest -q tests/test_integration_nvidia.py
```

Frontend:

```bash
cd frontend
npm run build
```

## Deployment

Recommended production shape:

1. Frontend on Vercel (`frontend/` as project root).
2. Backend on a dedicated Python host or container platform (`backend/`).
3. Managed PostgreSQL.
4. Run `alembic upgrade head` before starting the backend.
5. Set production secrets in the host, never in Git.

An optional Vercel serverless backend entrypoint is included, with streaming
and duration caveats. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [API reference](docs/API.md)
- [Claude Code](docs/CLAUDE_CODE.md)
- [OpenCode](docs/OPENCODE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Security](docs/SECURITY.md)

## Licence

MIT. Model licences and NVIDIA API Catalog terms still apply to model use.
