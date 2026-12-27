from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session, joinedload
from ..config import get_settings
from ..database import get_db
from ..deps import require_admin
from ..errors import GatewayError
from ..models import AIModel, APIRequest, Provider, UsageRecord, User
from ..schemas import ModelOut, ModelPatch, ProviderPatch, UserOut, UserPatch
from ..services.provider import NvidiaProvider
from ..services.registry import ensure_provider, sync_models
from .dashboard import request_out
from .models import model_out

router = APIRouter(prefix="/api/admin", tags=["admin"])
settings = get_settings()


@router.get("/overview")
def overview(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return {
        "users": int(db.scalar(select(func.count(User.id))) or 0),
        "models": int(db.scalar(select(func.count(AIModel.id))) or 0),
        "active_models": int(db.scalar(select(func.count(AIModel.id)).where(AIModel.is_active.is_(True))) or 0),
        "requests": int(db.scalar(select(func.count(APIRequest.id))) or 0),
        "failed_requests": int(
            db.scalar(select(func.count(APIRequest.id)).where(APIRequest.status != "success")) or 0
        ),
        "total_tokens": int(db.scalar(select(func.coalesce(func.sum(UsageRecord.total_tokens), 0))) or 0),
        "provider_configured": bool(settings.nvidia_api_key),
    }


@router.get("/health")
def health(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    provider = ensure_provider(db)
    return {
        "database": "ok",
        "provider": provider.slug,
        "provider_base_url": provider.base_url,
        "provider_key_configured": bool(settings.nvidia_api_key),
        "environment": settings.environment,
    }


@router.get("/users", response_model=list[UserOut])
def users(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return [UserOut.model_validate(user) for user in db.scalars(select(User).order_by(User.created_at)).all()]


@router.patch("/users/{user_id}", response_model=UserOut)
def patch_user(user_id: int, payload: UserPatch, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    user = db.get(User, user_id)
    if not user:
        raise GatewayError(404, "user_not_found", "User not found.", "not_found_error")
    if user.id == admin.id and (payload.role == "user" or payload.is_active is False):
        raise GatewayError(400, "cannot_demote_self", "You cannot demote or deactivate your own admin account.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.get("/models", response_model=list[ModelOut])
def admin_models(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    models = db.scalars(select(AIModel).options(joinedload(AIModel.provider)).order_by(AIModel.model_id)).all()
    return [model_out(model) for model in models]


@router.patch("/models/{model_id:path}", response_model=ModelOut)
def patch_model(model_id: str, payload: ModelPatch, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    model = db.scalar(select(AIModel).options(joinedload(AIModel.provider)).where(AIModel.model_id == model_id))
    if not model:
        raise GatewayError(404, "model_not_found", "Model not found.", "not_found_error")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(model, field, value)
    db.commit()
    db.refresh(model)
    return model_out(model)


@router.get("/provider")
def get_provider(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    provider = ensure_provider(db)
    return {
        "slug": provider.slug,
        "name": provider.name,
        "base_url": provider.base_url,
        "api_key_env_var": provider.api_key_env_var,
        "api_key_configured": bool(settings.nvidia_api_key),
        "is_active": provider.is_active,
    }


@router.patch("/provider")
def patch_provider(payload: ProviderPatch, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    provider = ensure_provider(db)
    data = payload.model_dump(exclude_unset=True)
    if data.get("base_url"):
        data["base_url"] = data["base_url"].rstrip("/")
    for field, value in data.items():
        setattr(provider, field, value)
    db.commit()
    db.refresh(provider)
    return {"slug": provider.slug, "name": provider.name, "base_url": provider.base_url, "is_active": provider.is_active}


@router.post("/models/sync")
async def sync(request: Request, _: User = Depends(require_admin), db: Session = Depends(get_db)):
    provider = ensure_provider(db)
    client = NvidiaProvider(
        base_url=provider.base_url,
        transport=getattr(request.app.state, "provider_transport", None),
    )
    return await sync_models(db, client)


@router.get("/requests")
def requests(_: User = Depends(require_admin), db: Session = Depends(get_db), limit: int = 100):
    rows = db.scalars(select(APIRequest).order_by(APIRequest.created_at.desc()).limit(min(limit, 500))).all()
    return [request_out(row) for row in rows]
