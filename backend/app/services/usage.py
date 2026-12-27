from sqlalchemy.orm import Session
from ..models import APIKey, APIRequest, UsageRecord


def record_request(
    db: Session,
    *,
    request_id: str,
    key: APIKey | None,
    model_id: str,
    protocol: str,
    status: str,
    status_code: int,
    latency_ms: int | None,
    streamed: bool,
    error_code: str | None = None,
    usage: dict | None = None,
) -> None:
    row = APIRequest(
        request_id=request_id,
        user_id=key.user_id if key else None,
        api_key_id=key.id if key else None,
        model_id=model_id or "unknown",
        protocol=protocol,
        status=status,
        status_code=status_code,
        error_code=error_code,
        latency_ms=latency_ms,
        streamed=streamed,
    )
    db.add(row)
    db.flush()
    if usage:
        input_tokens = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
        output_tokens = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)
        total = int(usage.get("total_tokens") or (input_tokens + output_tokens))
        db.add(
            UsageRecord(
                request_id=row.id,
                user_id=key.user_id if key else None,
                model_id=model_id or "unknown",
                input_tokens=input_tokens,
                output_tokens=output_tokens,
                total_tokens=total,
            )
        )
    db.commit()
