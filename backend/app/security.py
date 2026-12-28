import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from .config import get_settings
from .models import User

settings = get_settings()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)
    return "pbkdf2_sha256$600000$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(digest).decode()


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, iterations, salt_b64, digest_b64 = encoded.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), base64.b64decode(salt_b64), int(iterations)
        )
        return hmac.compare_digest(digest, base64.b64decode(digest_b64))
    except Exception:
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "ver": user.token_version,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key, algorithms=["HS256"])


def generate_api_key() -> tuple[str, str, str]:
    raw = "milo_live_" + secrets.token_urlsafe(32)
    return raw, raw[:18], hash_api_key(raw)


def hash_api_key(raw: str) -> str:
    # HMAC with the server secret means a database leak alone cannot be used
    # to test candidate keys offline as easily as a plain hash.
    return hmac.new(settings.secret_key.encode(), raw.encode(), hashlib.sha256).hexdigest()


def create_oauth_exchange_code(user: User) -> str:
    """Short-lived signed one-time code handed to the frontend after OAuth.

    The OAuth callback runs on the backend domain, so a cookie set there is
    third-party to the frontend. Instead the frontend exchanges this code
    through its same-origin proxy and receives a first-party cookie.
    """
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": str(user.id), "purpose": "oauth_exchange", "jti": secrets.token_urlsafe(24),
         "iat": now, "exp": now + timedelta(seconds=120)},
        settings.secret_key, algorithm="HS256",
    )


def decode_oauth_exchange_code(code: str) -> dict:
    payload = jwt.decode(code, settings.secret_key, algorithms=["HS256"])
    if payload.get("purpose") != "oauth_exchange":
        raise jwt.InvalidTokenError("wrong purpose")
    return payload
