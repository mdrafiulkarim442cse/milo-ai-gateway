import json
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..config import get_settings
from ..models import AIModel, Provider
from .provider import NvidiaProvider

settings = get_settings()
REGISTRY_PATH = Path(__file__).resolve().parents[1] / "model_registry.json"


def ensure_provider(db: Session) -> Provider:
    provider = db.scalar(select(Provider).where(Provider.slug == "nvidia"))
    if not provider:
        provider = Provider(
            slug="nvidia",
            name="NVIDIA NIM / API Catalog",
            base_url=settings.nvidia_base_url,
            api_key_env_var="NVIDIA_API_KEY",
            config={"protocol": "openai-compatible"},
        )
        db.add(provider)
        db.commit()
        db.refresh(provider)
    return provider


def seed_registry(db: Session) -> None:
    provider = ensure_provider(db)
    payload = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    for item in payload.get("models", []):
        existing = db.scalar(
            select(AIModel).where(AIModel.provider_id == provider.id, AIModel.model_id == item["model_id"])
        )
        if existing:
            # Registry capability corrections apply to existing rows too.
            if item.get("status") == "disabled":
                existing.is_active = False
                existing.status = "disabled"
            for field in ("supports_tools", "supports_streaming", "supports_vision"):
                if item.get(field) is not None:
                    setattr(existing, field, item[field])
            continue
        db.add(
            AIModel(
                provider_id=provider.id,
                model_id=item["model_id"],
                display_name=item.get("display_name") or item["model_id"],
                description=item.get("description"),
                context_length=item.get("context_length"),
                max_output_tokens=item.get("max_output_tokens"),
                supports_streaming=item.get("supports_streaming"),
                supports_tools=item.get("supports_tools"),
                supports_vision=item.get("supports_vision"),
                supports_system=item.get("supports_system"),
                protocols=["openai", "anthropic"],
                status=item.get("status", "listed"),
                model_metadata={"registry_source": payload.get("source")},
            )
        )
    db.commit()


def _first(item: dict, names: list[str]):
    for name in names:
        if item.get(name) is not None:
            return item[name]
    return None


async def sync_models(db: Session, provider_client: NvidiaProvider | None = None) -> dict:
    provider = ensure_provider(db)
    client = provider_client or NvidiaProvider(base_url=provider.base_url)
    remote = await client.list_models()
    now = datetime.now(timezone.utc)
    seen: set[str] = set()
    created = updated = 0
    for item in remote:
        model_id = str(item["id"])
        seen.add(model_id)
        model = db.scalar(
            select(AIModel).where(AIModel.provider_id == provider.id, AIModel.model_id == model_id)
        )
        context = _first(item, ["context_window", "context_length", "max_context_length"])
        supports_tools = _first(item, ["supports_tools", "supports_tool_calling", "tool_calling"])
        model_type = str(item.get("model_type") or "").lower()
        supports_vision = _first(item, ["supports_vision", "vision"])
        if supports_vision is None and model_type in {"vlm", "vision", "multimodal"}:
            supports_vision = True
        metadata = {k: v for k, v in item.items() if k not in {"id"}}
        if not model:
            model = AIModel(
                provider_id=provider.id,
                model_id=model_id,
                display_name=model_id.split("/")[-1].replace("-", " ").title(),
                protocols=["openai", "anthropic"],
            )
            db.add(model)
            created += 1
        else:
            updated += 1
        # Only overwrite capability facts when the provider actually states them.
        if isinstance(context, int):
            model.context_length = context
        if isinstance(supports_tools, bool):
            model.supports_tools = supports_tools
        if isinstance(supports_vision, bool):
            model.supports_vision = supports_vision
        model.status = "listed"
        model.is_active = True
        model.model_metadata = {**(model.model_metadata or {}), "provider": metadata}
        model.last_synced_at = now
    # Models that disappear from the provider list are marked, not deleted,
    # so historical usage remains meaningful.
    for model in db.scalars(select(AIModel).where(AIModel.provider_id == provider.id)).all():
        if model.model_id not in seen and model.last_synced_at is not None:
            model.status = "not_listed"
            model.is_active = False
    db.commit()
    return {"provider": provider.slug, "remote_models": len(remote), "created": created, "updated": updated, "synced_at": now.isoformat()}
