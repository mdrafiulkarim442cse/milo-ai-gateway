import hashlib
import secrets
from datetime import datetime, timezone
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import check_rate_limit, get_current_user
from ..errors import GatewayError
from ..models import SystemSetting, User
from ..schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut
from pydantic import BaseModel

from ..security import (
    create_access_token,
    create_oauth_exchange_code,
    decode_oauth_exchange_code,
    hash_password,
    verify_password,
)
from ..services import oauth as oauth_service

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        "milo_access_token",
        token,
        max_age=settings.access_token_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        # Frontend proxies /api same-origin, so the cookie is first-party.
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(payload: RegisterRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    check_rate_limit(f"auth:{request.client.host if request.client else 'unknown'}", settings.auth_rate_limit_per_minute)
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise GatewayError(409, "email_already_registered", "An account with this email already exists.")
    user_count = db.scalar(select(func.count(User.id))) or 0
    is_admin = bool(
        (settings.bootstrap_admin_email and email == settings.bootstrap_admin_email.lower())
        or (settings.allow_first_user_admin and user_count == 0)
    )
    user = User(
        email=email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role="admin" if is_admin else "user",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user)
    _set_cookie(response, token)
    return AuthResponse(user=UserOut.model_validate(user), access_token=token)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    check_rate_limit(f"auth:{request.client.host if request.client else 'unknown'}", settings.auth_rate_limit_per_minute)
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise GatewayError(401, "invalid_credentials", "Invalid email or password.", "authentication_error")
    if not user.is_active:
        raise GatewayError(403, "user_inactive", "This account is inactive.", "permission_error")
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    token = create_access_token(user)
    _set_cookie(response, token)
    return AuthResponse(user=UserOut.model_validate(user), access_token=token)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return UserOut.model_validate(user)


@router.post("/logout")
def logout(response: Response, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Bumping token_version revokes every existing session for this user.
    user.token_version += 1
    db.commit()
    response.delete_cookie(
        "milo_access_token",
        path="/",
        secure=settings.cookie_secure,
        samesite="lax",
    )
    return {"ok": True}


def _is_admin_for_new_user(db: Session, email: str) -> bool:
    user_count = db.scalar(select(func.count(User.id))) or 0
    return bool(
        (settings.bootstrap_admin_email and email == settings.bootstrap_admin_email.lower())
        or (settings.allow_first_user_admin and user_count == 0)
    )


def _find_or_create_oauth_user(db: Session, profile: oauth_service.OAuthProfile) -> User:
    user = db.scalar(
        select(User).where(
            User.oauth_provider == profile.provider,
            User.oauth_subject == profile.subject,
        )
    )
    if user is None and profile.email and profile.email_verified:
        # Link to the existing password account with the same verified email.
        user = db.scalar(select(User).where(User.email == profile.email))
    if user is None:
        # Providers without an email (Instagram, sometimes X) get a stable
        # placeholder so the unique-email schema holds; identity is the
        # provider + subject pair above.
        email = profile.email if (profile.email and profile.email_verified) else (
            f"{profile.provider}_{profile.subject}@oauth.milo.local"
        )
        user = User(
            email=email,
            full_name=profile.full_name,
            # Random unusable password: OAuth users sign in via the provider.
            password_hash=hash_password(secrets.token_urlsafe(48)),
            role="admin" if _is_admin_for_new_user(db, email) else "user",
            is_active=True,
            oauth_provider=profile.provider,
            oauth_subject=profile.subject,
        )
        db.add(user)
    else:
        user.oauth_provider = profile.provider
        user.oauth_subject = profile.subject
        if not user.full_name and profile.full_name:
            user.full_name = profile.full_name
    if not user.is_active:
        raise GatewayError(403, "user_inactive", "This account is inactive.", "permission_error")
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user


def _callback_uri(request: Request, provider: str) -> str:
    return str(request.url_for("oauth_callback", provider=provider))


@router.get("/oauth/providers")
def oauth_providers():
    """Which social-login providers are configured (drives the buttons)."""
    return {"providers": oauth_service.configured_providers()}


@router.get("/oauth/{provider}/start")
def oauth_start(provider: str, request: Request):
    check_rate_limit(
        f"auth:{request.client.host if request.client else 'unknown'}",
        settings.auth_rate_limit_per_minute,
    )
    spec = oauth_service.get_spec(provider)
    url = oauth_service.build_authorize_url(spec, _callback_uri(request, provider))
    return RedirectResponse(url, status_code=302)


@router.get("/oauth/{provider}/callback", name="oauth_callback")
async def oauth_callback(
    provider: str,
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    spec = oauth_service.get_spec(provider)
    if error or not code:
        message = quote(f"{spec.label} sign-in was cancelled or denied.")
        return RedirectResponse(f"{settings.frontend_url}/login?error={message}", status_code=302)
    try:
        profile = await oauth_service.complete_flow(
            spec,
            code,
            state,
            _callback_uri(request, provider),
            transport=getattr(request.app.state, "oauth_transport", None),
        )
        user = _find_or_create_oauth_user(db, profile)
    except GatewayError as exc:
        return RedirectResponse(
            f"{settings.frontend_url}/login?error={quote(exc.message)}", status_code=302
        )
    code = create_oauth_exchange_code(user)
    return RedirectResponse(
        f"{settings.frontend_url}/auth/callback?code={quote(code)}", status_code=302
    )


class OAuthExchangeRequest(BaseModel):
    code: str


@router.post("/oauth/exchange", response_model=AuthResponse)
def oauth_exchange(payload: OAuthExchangeRequest, response: Response, db: Session = Depends(get_db)):
    try:
        claims = decode_oauth_exchange_code(payload.code)
    except Exception:
        raise GatewayError(401, "oauth_exchange_invalid", "Sign-in code is invalid or expired.", "authentication_error")
    # Single-use: record the code id; a replay finds it already present.
    marker = "oauth_exchange_used:" + hashlib.sha256(str(claims.get("jti", "")).encode()).hexdigest()
    if db.scalar(select(SystemSetting).where(SystemSetting.key == marker)):
        raise GatewayError(401, "oauth_exchange_used", "Sign-in code was already used.", "authentication_error")
    db.add(SystemSetting(key=marker, value={}))
    user = db.get(User, int(claims["sub"]))
    if not user or not user.is_active:
        db.rollback()
        raise GatewayError(401, "oauth_exchange_invalid", "Sign-in code is invalid or expired.", "authentication_error")
    db.commit()
    token = create_access_token(user)
    _set_cookie(response, token)
    return AuthResponse(user=UserOut.model_validate(user), access_token=token)
