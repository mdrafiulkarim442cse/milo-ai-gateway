# Architecture

## Components

- **Frontend** (`frontend/`): Next.js App Router, TypeScript, Tailwind,
  shadcn/ui-style components, Lucide icons. It calls only MILO's `/api/*`
  dashboard endpoints and never receives provider credentials.
- **Backend** (`backend/app/`): FastAPI routers for auth, models, keys,
  dashboard, admin, and gateway; services for the NVIDIA adapter, registry
  sync, Anthropic translation, and usage recording.
- **Database**: PostgreSQL in production, SQLite for local development.
  SQLAlchemy models: users, providers, models, API keys, API requests, usage
  records, system settings. Alembic owns schema changes.

## Request flow

1. Client sends a MILO key.
2. Gateway validates the key hash, expiry, revocation, model allow-list, and
   per-key rate limit.
3. Registry compatibility checks run (tools, vision, streaming, known limits).
4. Anthropic requests are translated to OpenAI format when needed.
5. NVIDIA adapter calls `POST {NVIDIA_BASE_URL}/chat/completions` with the
   backend-only provider key. Transient non-streaming failures retry with
   backoff; accounts/keys are never rotated.
6. Response or SSE stream is translated back to the client's protocol.
7. Request status, latency, and provider-reported token usage are recorded.
   Prompts and secrets are not stored or logged.

## Registry design

`backend/app/model_registry.json` seeds a small starting catalog. Admin sync
calls NVIDIA `GET /models`, upserts models, records provider-stated metadata,
and marks disappeared models `not_listed` instead of deleting history.

Capability fields are nullable. Unknown is displayed as unknown and is not
advertised as support.

## Scaling notes

- Run multiple backend replicas behind a load balancer with managed Postgres.
- Replace in-process rate limiting with Redis before multi-replica production.
- Add a job queue if model sync or analytics aggregation becomes heavy.
- Add provider adapters behind the same service interface for future providers.
