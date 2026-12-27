import json
import time
from collections.abc import AsyncIterator
import httpx
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from ..config import get_settings
from ..database import SessionLocal, get_db
from ..deps import authenticate_api_key
from ..errors import GatewayError
from ..models import AIModel, APIKey
from ..schemas import AnthropicMessageRequest, OpenAIChatRequest
from ..services.provider import OpenAICompatibleProvider
from ..services.translation import (
    AnthropicStreamTranslator,
    anthropic_has_image,
    anthropic_to_openai,
    estimate_tokens,
    openai_has_image,
    openai_to_anthropic,
    sse,
)
from ..services.usage import record_request

router = APIRouter(tags=["gateway"])
settings = get_settings()

OPENAI_PASSTHROUGH = {
    "messages", "model", "stream", "temperature", "top_p", "max_tokens",
    "max_completion_tokens", "tools", "tool_choice", "stop", "presence_penalty",
    "frequency_penalty", "seed", "response_format", "parallel_tool_calls",
    "stream_options", "user", "logit_bias", "n",
}


def _provider(request: Request, model: AIModel) -> OpenAICompatibleProvider:
    # Route by the model's provider: its base URL and its own env-var key.
    # A missing key raises a clear 503 naming that provider; MILO never
    # falls back to another provider or key.
    slug = model.provider.slug if model.provider else "nvidia"
    return OpenAICompatibleProvider.for_slug(
        slug,
        base_url=model.provider.base_url if model.provider else None,
        transport=getattr(request.app.state, "provider_transport", None),
    )


# Claude Desktop only accepts Anthropic-looking model IDs in its picker, so
# these aliases route to the best verified MILO models behind the scenes.
MODEL_ALIASES = {
    "claude-sonnet-5": "nvidia/nemotron-3.5-lightning-30b-a3b",
    "claude-opus-5": "qwen/qwen4-35b-a3b",
    "claude-haiku-5": "poolside/laguna-xs-2.1",
    # Same models with thinking left on (suffix -thinking).
    "claude-sonnet-5-thinking": "nvidia/nemotron-3.5-lightning-30b-a3b",
    "claude-opus-5-thinking": "qwen/qwen4-35b-a3b",
    "claude-sonnet-5-vl": "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "claude-sonnet-5-glm": "z-ai/glm-5.3:free",
    "claude-sonnet-5-gemini": "gemini-3.5-flash-lite",
    "claude-haiku-5-gemma": "google/gemma-4-31b-it:free",
}


def _resolve_model(db: Session, key: APIKey, model_id: str) -> AIModel:
    model_id = MODEL_ALIASES.get(model_id, model_id)
    if key.allowed_models and model_id not in key.allowed_models:
        raise GatewayError(403, "model_not_allowed", "This API key is not allowed to use that model.", "permission_error")
    model = db.scalar(
        select(AIModel).options(joinedload(AIModel.provider)).where(AIModel.model_id == model_id)
    )
    if not model or not model.is_active:
        raise GatewayError(
            404,
            "model_not_found",
            "Model is not in the active MILO catalog. Check GET /v1/models.",
            "not_found_error",
        )
    if model.provider and not model.provider.is_active:
        raise GatewayError(503, "provider_disabled",
                           f"The {model.provider.slug} provider is disabled by an administrator.", "api_error")
    return model


def _check_compatibility(model: AIModel, *, stream: bool, tools: bool, vision: bool, max_tokens: int | None) -> None:
    if stream and model.supports_streaming is False:
        raise GatewayError(400, "streaming_not_supported", "This model is marked as not supporting streaming.")
    if stream and model.supports_streaming is None and not settings.allow_unverified_streaming:
        raise GatewayError(400, "streaming_unverified", "Streaming is not verified for this model in the MILO registry.")
    if tools and model.supports_tools is not True and not (
        model.supports_tools is None and settings.allow_unverified_tool_calling
    ):
        raise GatewayError(
            400,
            "tool_calling_not_verified",
            "Tool calling is not verified for this model. Choose a model whose catalog entry says tools are supported, or verify it and update the registry as admin.",
        )
    if vision and model.supports_vision is not True and not (
        model.supports_vision is None and settings.allow_unverified_vision
    ):
        raise GatewayError(400, "vision_not_verified", "Multimodal image input is not verified for this model.")
    if max_tokens and model.context_length and max_tokens > model.context_length:
        raise GatewayError(400, "context_length_exceeded", "max_tokens exceeds the model's known context length.")
    if max_tokens and model.max_output_tokens and max_tokens > model.max_output_tokens:
        raise GatewayError(400, "max_output_exceeded", "max_tokens exceeds the model's known maximum output.")


def _record(db: Session, request: Request, key: APIKey | None, model_id: str, protocol: str,
            status_code: int, started: float, streamed: bool, usage: dict | None = None,
            error_code: str | None = None) -> None:
    record_request(
        db,
        request_id=getattr(request.state, "request_id", "unknown"),
        key=key,
        model_id=model_id,
        protocol=protocol,
        status="success" if status_code < 400 else "error",
        status_code=status_code,
        latency_ms=int((time.monotonic() - started) * 1000),
        streamed=streamed,
        usage=usage,
        error_code=error_code,
    )


@router.get("/v1/models")
def openai_models(request: Request, db: Session = Depends(get_db)):
    # Catalog is public (same data as /api/models) so client model discovery
    # (e.g. Claude Desktop) works before/without a key; a valid key still
    # narrows the list to its allowed models. Inference stays key-gated.
    try:
        key = authenticate_api_key(request, db)
    except GatewayError:
        key = None
    query = select(AIModel).where(AIModel.is_active.is_(True)).order_by(AIModel.model_id)
    if key is not None and key.allowed_models:
        query = query.where(AIModel.model_id.in_(key.allowed_models))
    models = db.scalars(query).all()
    return {
        "object": "list",
        "has_more": False,
        "first_id": models[0].model_id if models else None,
        "last_id": models[-1].model_id if models else None,
        "data": [
            {
                "id": model.model_id,
                "type": "model",
                "display_name": model.display_name or model.model_id,
                "created_at": model.created_at.isoformat() if model.created_at else None,
                "object": "model",
                "created": int(model.created_at.timestamp()) if model.created_at else 0,
                "owned_by": model.provider.slug if model.provider else "nvidia",
                # Extra MILO fields; OpenAI clients ignore unknown fields.
                "context_length": model.context_length,
                "supports_tools": model.supports_tools,
                "supports_streaming": model.supports_streaming,
                "supports_vision": model.supports_vision,
            }
            for model in models
        ],
    }


@router.get("/v1/models/{model_id:path}")
def openai_model(model_id: str, request: Request, db: Session = Depends(get_db)):
    key = authenticate_api_key(request, db)
    model = _resolve_model(db, key, model_id)
    return {
        "id": model.model_id,
        "object": "model",
        "created": int(model.created_at.timestamp()) if model.created_at else 0,
        "owned_by": model.provider.slug if model.provider else "nvidia",
        "context_length": model.context_length,
        "supports_tools": model.supports_tools,
        "supports_streaming": model.supports_streaming,
        "supports_vision": model.supports_vision,
    }


async def _stream_openai(request: Request, key_id: int, model_id: str, payload: dict,
                         client: httpx.AsyncClient, response: httpx.Response,
                         started: float, client_requested_usage: bool) -> AsyncIterator[bytes]:
    usage: dict | None = None
    status_code = 200
    error_code = None
    try:
        async for line in response.aiter_lines():
            if not line:
                continue
            if line.startswith("data:"):
                data = line[5:].strip()
                if data == "[DONE]":
                    yield b"data: [DONE]\n\n"
                    continue
                try:
                    chunk = json.loads(data)
                except json.JSONDecodeError:
                    continue
                if isinstance(chunk, dict) and chunk.get("usage"):
                    usage = chunk["usage"]
                    if not client_requested_usage and not chunk.get("choices"):
                        continue
                yield f"data: {json.dumps(chunk, separators=(',', ':'))}\n\n".encode()
    except httpx.HTTPError:
        status_code = 502
        error_code = "stream_interrupted"
        yield b'data: {"error":{"message":"Provider stream interrupted.","type":"api_error","code":"stream_interrupted"}}\n\n'
        yield b"data: [DONE]\n\n"
    finally:
        await response.aclose()
        await client.aclose()
        with SessionLocal() as db:
            key = db.get(APIKey, key_id)
            _record(db, request, key, model_id, "openai", status_code, started, True, usage, error_code)


async def _stream_anthropic(request: Request, key_id: int, model_id: str,
                            client: httpx.AsyncClient, response: httpx.Response,
                            started: float) -> AsyncIterator[bytes]:
    translator = AnthropicStreamTranslator(model_id)
    status_code = 200
    error_code = None
    try:
        for event in translator.start():
            yield event
        async for line in response.aiter_lines():
            if not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if data == "[DONE]":
                break
            try:
                chunk = json.loads(data)
            except json.JSONDecodeError:
                continue
            if isinstance(chunk, dict):
                for event in translator.feed(chunk):
                    yield event
        for event in translator.finish():
            yield event
    except httpx.HTTPError:
        status_code = 502
        error_code = "stream_interrupted"
        yield sse("error", {"type": "error", "error": {"type": "api_error", "message": "Provider stream interrupted."}})
    finally:
        await response.aclose()
        await client.aclose()
        with SessionLocal() as db:
            key = db.get(APIKey, key_id)
            _record(db, request, key, model_id, "anthropic", status_code, started, True, translator.usage, error_code)


@router.post("/v1/chat/completions")
async def chat_completions(payload: OpenAIChatRequest, request: Request, db: Session = Depends(get_db)):
    started = time.monotonic()
    key: APIKey | None = None
    try:
        key = authenticate_api_key(request, db)
        model = _resolve_model(db, key, payload.model)
        raw = payload.model_dump(exclude_none=True)
        provider_payload = {k: v for k, v in raw.items() if k in OPENAI_PASSTHROUGH}
        provider_payload["model"] = model.model_id
        if (model.provider.slug if model.provider else "nvidia") == "nvidia":
            provider_payload.setdefault("chat_template_kwargs", {"enable_thinking": payload.model.endswith("-thinking")})
        _check_compatibility(
            model,
            stream=payload.stream,
            tools=bool(payload.tools),
            vision=openai_has_image(provider_payload),
            max_tokens=payload.max_tokens or payload.max_completion_tokens,
        )
        provider = _provider(request, model)
        if payload.stream:
            client_requested_usage = bool((payload.stream_options or {}).get("include_usage")) if hasattr(payload, "stream_options") else False
            if (model.provider.slug if model.provider else "nvidia") != "google":
                provider_payload["stream_options"] = {"include_usage": True}
            client, response = await provider.open_chat_stream(provider_payload)
            return StreamingResponse(
                _stream_openai(request, key.id, payload.model, provider_payload, client, response, started, client_requested_usage),
                media_type="text/event-stream",
                headers={"Cache-Control": "no-cache", "x-request-id": request.state.request_id},
            )
        result = await provider.chat_completion(provider_payload)
        _record(db, request, key, payload.model, "openai", 200, started, False, result.get("usage"))
        return JSONResponse(result, headers={"x-request-id": request.state.request_id})
    except GatewayError as exc:
        _record(db, request, key, payload.model, "openai", exc.status_code, started, payload.stream, error_code=exc.code)
        raise


@router.post("/v1/messages")
async def anthropic_messages(payload: AnthropicMessageRequest, request: Request, db: Session = Depends(get_db)):
    started = time.monotonic()
    key: APIKey | None = None
    try:
        key = authenticate_api_key(request, db)
        model = _resolve_model(db, key, payload.model)
        raw = payload.model_dump(exclude_none=True)
        _check_compatibility(
            model,
            stream=payload.stream,
            tools=bool(payload.tools),
            vision=anthropic_has_image(raw),
            max_tokens=payload.max_tokens,
        )
        provider_payload = anthropic_to_openai(raw)
        provider_payload["model"] = model.model_id
        thinking_on = payload.model.endswith("-thinking") or (
            isinstance(raw.get("thinking"), dict) and raw["thinking"].get("type") == "enabled"
        )
        if (model.provider.slug if model.provider else "nvidia") == "nvidia":
            provider_payload.setdefault("chat_template_kwargs", {"enable_thinking": thinking_on})
        provider = _provider(request, model)
        if payload.stream:
            if (model.provider.slug if model.provider else "nvidia") != "google":
                provider_payload["stream_options"] = {"include_usage": True}
            client, response = await provider.open_chat_stream(provider_payload)
            return StreamingResponse(
                _stream_anthropic(request, key.id, payload.model, client, response, started),
                media_type="text/event-stream",
                headers={"Cache-Control": "no-cache", "x-request-id": request.state.request_id},
            )
        result = await provider.chat_completion(provider_payload)
        translated = openai_to_anthropic(result, payload.model)
        _record(db, request, key, payload.model, "anthropic", 200, started, False, result.get("usage"))
        return JSONResponse(translated, headers={"x-request-id": request.state.request_id})
    except GatewayError as exc:
        _record(db, request, key, payload.model, "anthropic", exc.status_code, started, payload.stream, error_code=exc.code)
        raise


@router.post("/v1/messages/count_tokens")
async def count_tokens(payload: AnthropicMessageRequest, request: Request, db: Session = Depends(get_db)):
    key = authenticate_api_key(request, db)
    _resolve_model(db, key, payload.model)
    # Estimate only: NVIDIA does not expose Anthropic token counting here.
    return {"input_tokens": estimate_tokens(payload.model_dump(exclude_none=True))}
