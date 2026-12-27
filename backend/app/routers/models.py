from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from ..database import get_db
from ..models import AIModel
from ..schemas import ModelOut

router = APIRouter(prefix="/api/models", tags=["models"])


def model_out(model: AIModel) -> ModelOut:
    return ModelOut(
        id=model.id,
        model_id=model.model_id,
        display_name=model.display_name,
        provider=model.provider.slug if model.provider else "nvidia",
        description=model.description,
        context_length=model.context_length,
        max_output_tokens=model.max_output_tokens,
        supports_streaming=model.supports_streaming,
        supports_tools=model.supports_tools,
        supports_vision=model.supports_vision,
        supports_system=model.supports_system,
        protocols=model.protocols or [],
        status=model.status,
        is_active=model.is_active,
        last_synced_at=model.last_synced_at,
    )


@router.get("", response_model=list[ModelOut])
def list_models(db: Session = Depends(get_db)):
    models = db.scalars(
        select(AIModel).options(joinedload(AIModel.provider)).where(AIModel.is_active.is_(True)).order_by(AIModel.model_id)
    ).all()
    return [model_out(model) for model in models]
