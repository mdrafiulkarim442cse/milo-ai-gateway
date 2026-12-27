from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from ..errors import GatewayError
from ..models import APIKey, APIRequest, UsageRecord, User
from ..schemas import APIKeyCreate, APIKeyCreated, APIKeyOut
from ..security import generate_api_key

router = APIRouter(prefix="/api/keys", tags=["api-keys"])


def _out(db: Session, key: APIKey) -> APIKeyOut:
    request_count = db.scalar(select(func.count(APIRequest.id)).where(APIRequest.api_key_id == key.id)) or 0
    total_tokens = db.scalar(
        select(func.coalesce(func.sum(UsageRecord.total_tokens), 0))
        .join(APIRequest, UsageRecord.request_id == APIRequest.id)
        .where(APIRequest.api_key_id == key.id)
    ) or 0
    return APIKeyOut(
        id=key.id,
        name=key.name,
        prefix=key.prefix,
        allowed_models=key.allowed_models,
        rate_limit_per_minute=key.rate_limit_per_minute,
        expires_at=key.expires_at,
        revoked_at=key.revoked_at,
        last_used_at=key.last_used_at,
        created_at=key.created_at,
        request_count=int(request_count),
        total_tokens=int(total_tokens),
    )


@router.get("", response_model=list[APIKeyOut])
def list_keys(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    keys = db.scalars(select(APIKey).where(APIKey.user_id == user.id).order_by(APIKey.created_at.desc())).all()
    return [_out(db, key) for key in keys]


@router.post("", response_model=APIKeyCreated, status_code=201)
def create_key(payload: APIKeyCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    raw, prefix, key_hash = generate_api_key()
    key = APIKey(
        user_id=user.id,
        name=payload.name,
        prefix=prefix,
        key_hash=key_hash,
        allowed_models=payload.allowed_models,
        rate_limit_per_minute=payload.rate_limit_per_minute,
        expires_at=payload.expires_at,
    )
    db.add(key)
    db.commit()
    db.refresh(key)
    # The raw key is returned exactly once, in this response.
    return APIKeyCreated(**_out(db, key).model_dump(), api_key=raw)


@router.delete("/{key_id}", response_model=APIKeyOut)
def revoke_key(key_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    key = db.scalar(select(APIKey).where(APIKey.id == key_id, APIKey.user_id == user.id))
    if not key:
        raise GatewayError(404, "key_not_found", "API key not found.", "not_found_error")
    if key.revoked_at is None:
        key.revoked_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(key)
    return _out(db, key)
