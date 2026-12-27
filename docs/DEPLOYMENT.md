# Deployment

## Recommended production topology

| Piece | Host |
|---|---|
| Frontend | Vercel, project root `frontend/` |
| Backend | Dedicated Python/container host, root `backend/` |
| Database | Managed PostgreSQL |

This avoids serverless duration limits for long model streams.

## GitHub

```bash
git init
git add .
git commit -m "Initial MILO AI Gateway"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/milo-ai-gateway.git
git push -u origin main
```

Confirm no `.env` files are tracked before pushing.

## Backend environment

```env
ENVIRONMENT=production
SECRET_KEY=<32+ random characters>
DATABASE_URL=postgresql+psycopg://user:password@host:5432/milo
CORS_ORIGINS=https://your-frontend.example.com
COOKIE_SECURE=true
ALLOW_FIRST_USER_ADMIN=false
BOOTSTRAP_ADMIN_EMAIL=you@example.com
NVIDIA_API_KEY=<your NVIDIA key>
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
```

If frontend and backend are on different sites, cookie behaviour depends on
your domains. Prefer subdomains of one site (for example `app.example.com` and
`api.example.com`) so the HTTP-only session cookie works with `SameSite=Lax`.

Run migrations, then start:

```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Or build `backend/Dockerfile`.

## Frontend on Vercel

1. Import the GitHub repository into Vercel.
2. Set Root Directory to `frontend`.
3. Set environment variables:

```env
NEXT_PUBLIC_API_URL=https://api.example.com
NEXT_PUBLIC_GATEWAY_URL=https://api.example.com
```

4. Deploy, register the bootstrap admin, create a key, sync models.

## Optional backend on Vercel

`backend/api/index.py` and `backend/vercel.json` provide a serverless entry.
Use a separate Vercel project with root `backend/`, set the backend env vars,
and run Alembic migrations from your machine or CI against the production
database.

Caveats:

- Function duration limits can cut long generations and streams.
- In-process rate limits reset per instance.
- Cold starts add latency.
- A dedicated backend host is recommended for Claude Code/OpenCode traffic.

## Post-deploy checklist

- `GET /health` returns `status: ok`.
- Register/login works over HTTPS.
- Admin model sync succeeds.
- OpenAI and Anthropic test calls succeed with a MILO key.
- Streaming test succeeds from the deployed backend.
- `ALLOW_FIRST_USER_ADMIN=false` after bootstrap.
- Secrets exist only in host environment settings.
