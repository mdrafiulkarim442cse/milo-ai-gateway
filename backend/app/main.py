import logging
import secrets
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from .config import get_settings
from .database import Base, SessionLocal, engine
from .errors import GatewayError, error_response
from .routers import admin, auth, dashboard, gateway, keys, models
from .services.registry import seed_registry, sync_models

settings = get_settings()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("milo")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Local/dev convenience. Production should run Alembic migrations;
    # create_all is harmless when tables already exist.
    Base.metadata.create_all(bind=engine)
    # create_all does not alter existing tables; add the OAuth columns to a
    # pre-existing users table (idempotent, Postgres + SQLite).
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(32)"))
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS oauth_subject VARCHAR(255)"))
            conn.execute(text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_users_oauth_identity "
                "ON users (oauth_provider, oauth_subject)"
            ))
        else:
            cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
            if "oauth_provider" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN oauth_provider VARCHAR(32)"))
            if "oauth_subject" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN oauth_subject VARCHAR(255)"))
    with SessionLocal() as db:
        seed_registry(db)
        if settings.sync_models_on_startup:
            try:
                await sync_models(db)
            except Exception as exc:  # catalog sync must not prevent boot
                logger.warning("Model sync on startup failed: %s", type(exc).__name__)
    yield


app = FastAPI(
    title="MILO AI Gateway API",
    description="One API. Multiple Models. One Gateway. NVIDIA NIM through OpenAI- and Anthropic-compatible interfaces.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "x-api-key", "anthropic-version", "anthropic-beta"],
)


@app.middleware("http")
async def request_context(request: Request, call_next):
    request.state.request_id = request.headers.get("x-request-id") or f"req_{secrets.token_hex(12)}"
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > settings.max_request_bytes:
        return error_response(request, 413, "request_too_large", "Request body is too large.")
    started = time.monotonic()
    response = await call_next(request)
    response.headers["x-request-id"] = request.state.request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    # Never log bodies, prompts, or credentials.
    logger.info("%s %s %s %sms", request.method, request.url.path, response.status_code,
                int((time.monotonic() - started) * 1000))
    return response


@app.exception_handler(GatewayError)
async def gateway_error_handler(request: Request, exc: GatewayError):
    return error_response(request, exc.status_code, exc.code, exc.message, exc.error_type)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    message = str(first.get("msg") or "Invalid request format.")
    return error_response(request, 400, "invalid_request", message)


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error")
    return error_response(request, 500, "internal_error", "Internal server error.", "api_error")


@app.get("/health", tags=["system"])
def health():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok", "service": "milo-ai-gateway", "provider_configured": bool(settings.nvidia_api_key)}


@app.get("/", tags=["system"])
def root():
    return {
        "name": "MILO AI Gateway",
        "tagline": "One API. Multiple Models. One Gateway.",
        "docs": "/docs",
        "openai_base_url": "/v1",
        "anthropic_messages": "/v1/messages",
    }


app.include_router(auth.router)
app.include_router(models.router)
app.include_router(keys.router)
app.include_router(dashboard.router)
app.include_router(admin.router)
app.include_router(gateway.router)
