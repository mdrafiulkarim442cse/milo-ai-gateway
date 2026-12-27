import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session
from .config import get_settings
from .database import get_db
from .errors import GatewayError
from .models import APIKey, User
from .security import decode_access_token, hash_api_key

settings = get_settings()
_buckets: dict[str, deque[float]] = defaultdict(deque)


def check_rate_limit(bucket: str, limit: int) -> None:
    now = time.monotonic()
    queue = _buckets[bucket]
    while queue and queue[0] <= now - 60:
        queue.popleft()
    if len(queue) >= limit:
        raise GatewayError(429, "rate_limit_exceeded", "Rate limit exceeded. Try again shortly.", "rate_limit_error")
    queue.append(now)


def bearer_token(request: Request) -> str | None:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return request.headers.get("x-api-key")


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get("milo_access_token") or bearer_token(request)
    if not token:
        raise GatewayError(401, "authentication_required", "Authentication required.", "authentication_error")
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except Exception:
        raise GatewayError(401, "invalid_token", "Invalid or expired session.", "authentication_error")
    user = db.get(User, user_id)
    if not user or not user.is_active or user.token_version != payload.get("ver"):
        raise GatewayError(401, "invalid_token", "Invalid or expired session.", "authentication_error")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise GatewayError(403, "admin_required", "Administrator access required.", "permission_error")
    return user


def authenticate_api_key(request: Request, db: Session) -> APIKey:
    raw = bearer_token(request)
    if not raw:
        raise GatewayError(401, "missing_api_key", "Missing MILO API key.", "authentication_error")
    key = db.scalar(select(APIKey).where(APIKey.key_hash == hash_api_key(raw)))
    if not key:
        raise GatewayError(401, "invalid_api_key", "Invalid MILO API key.", "authentication_error")
    now = datetime.now(timezone.utc)
    expires = key.expires_at
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if key.revoked_at is not None:
        raise GatewayError(401, "revoked_api_key", "This MILO API key has been revoked.", "authentication_error")
    if expires is not None and expires <= now:
        raise GatewayError(401, "expired_api_key", "This MILO API key has expired.", "authentication_error")
    if not key.user or not key.user.is_active:
        raise GatewayError(403, "user_inactive", "The key owner is inactive.", "permission_error")
    limit = key.rate_limit_per_minute or settings.default_rate_limit_per_minute
    check_rate_limit(f"api-key:{key.id}", limit)
    key.last_used_at = now
    db.commit()
    db.refresh(key)
    return key
