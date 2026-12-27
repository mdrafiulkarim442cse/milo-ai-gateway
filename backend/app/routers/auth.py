from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..deps import check_rate_limit, get_current_user
from ..errors import GatewayError
from ..models import User
from ..schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        "milo_access_token",
        token,
        max_age=settings.access_token_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        # Cross-site frontend/backend (e.g. separate Vercel domains) needs
        # SameSite=None, which browsers only accept with Secure.
        samesite="none" if settings.cookie_secure else "lax",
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
        samesite="none" if settings.cookie_secure else "lax",
    )
    return {"ok": True}
