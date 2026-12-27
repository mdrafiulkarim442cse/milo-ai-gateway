from datetime import date, datetime, time, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import get_current_user
from ..models import AIModel, APIRequest, UsageRecord, User

router = APIRouter(prefix="/api", tags=["dashboard"])


def _range(start: date | None, end: date | None):
    start_dt = datetime.combine(start, time.min, tzinfo=timezone.utc) if start else None
    end_dt = datetime.combine(end + timedelta(days=1), time.min, tzinfo=timezone.utc) if end else None
    return start_dt, end_dt


@router.get("/dashboard/summary")
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    base = select(APIRequest).where(APIRequest.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    successful = db.scalar(
        select(func.count(APIRequest.id)).where(APIRequest.user_id == user.id, APIRequest.status == "success")
    ) or 0
    failed = db.scalar(
        select(func.count(APIRequest.id)).where(APIRequest.user_id == user.id, APIRequest.status != "success")
    ) or 0
    tokens = db.scalar(
        select(func.coalesce(func.sum(UsageRecord.total_tokens), 0)).where(UsageRecord.user_id == user.id)
    ) or 0
    input_tokens = db.scalar(
        select(func.coalesce(func.sum(UsageRecord.input_tokens), 0)).where(UsageRecord.user_id == user.id)
    ) or 0
    output_tokens = db.scalar(
        select(func.coalesce(func.sum(UsageRecord.output_tokens), 0)).where(UsageRecord.user_id == user.id)
    ) or 0
    available_models = db.scalar(select(func.count(AIModel.id)).where(AIModel.is_active.is_(True))) or 0
    recent = db.scalars(
        select(APIRequest).where(APIRequest.user_id == user.id).order_by(APIRequest.created_at.desc()).limit(10)
    ).all()
    since = datetime.now(timezone.utc) - timedelta(days=13)
    daily_rows = db.execute(
        select(func.date(APIRequest.created_at), func.count(APIRequest.id))
        .where(APIRequest.user_id == user.id, APIRequest.created_at >= since)
        .group_by(func.date(APIRequest.created_at))
        .order_by(func.date(APIRequest.created_at))
    ).all()
    return {
        "total_requests": int(total),
        "successful_requests": int(successful),
        "failed_requests": int(failed),
        "total_tokens": int(tokens),
        "input_tokens": int(input_tokens),
        "output_tokens": int(output_tokens),
        "available_models": int(available_models),
        "daily_requests": [{"date": str(day), "requests": int(count)} for day, count in daily_rows],
        "recent_activity": [request_out(row) for row in recent],
    }


def request_out(row: APIRequest) -> dict:
    return {
        "id": row.id,
        "request_id": row.request_id,
        "model_id": row.model_id,
        "protocol": row.protocol,
        "status": row.status,
        "status_code": row.status_code,
        "error_code": row.error_code,
        "latency_ms": row.latency_ms,
        "streamed": row.streamed,
        "input_tokens": row.usage.input_tokens if row.usage else 0,
        "output_tokens": row.usage.output_tokens if row.usage else 0,
        "total_tokens": row.usage.total_tokens if row.usage else 0,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


@router.get("/usage")
def usage(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    start_date: date | None = None,
    end_date: date | None = None,
    model: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    start_dt, end_dt = _range(start_date, end_date)
    filters = [APIRequest.user_id == user.id]
    if start_dt:
        filters.append(APIRequest.created_at >= start_dt)
    if end_dt:
        filters.append(APIRequest.created_at < end_dt)
    if model:
        filters.append(APIRequest.model_id == model)
    rows = db.scalars(
        select(APIRequest).where(*filters).order_by(APIRequest.created_at.desc()).limit(limit).offset(offset)
    ).all()
    total = db.scalar(select(func.count(APIRequest.id)).where(*filters)) or 0
    model_rows = db.execute(
        select(
            APIRequest.model_id,
            func.count(APIRequest.id),
            func.sum(case((APIRequest.status == "success", 1), else_=0)),
            func.coalesce(func.avg(APIRequest.latency_ms), 0),
        )
        .where(*filters)
        .group_by(APIRequest.model_id)
        .order_by(func.count(APIRequest.id).desc())
    ).all()
    token_rows = {
        row[0]: int(row[1] or 0)
        for row in db.execute(
            select(UsageRecord.model_id, func.sum(UsageRecord.total_tokens))
            .join(APIRequest, UsageRecord.request_id == APIRequest.id)
            .where(*filters)
            .group_by(UsageRecord.model_id)
        ).all()
    }
    daily_rows = db.execute(
        select(func.date(APIRequest.created_at), func.count(APIRequest.id))
        .where(*filters)
        .group_by(func.date(APIRequest.created_at))
        .order_by(func.date(APIRequest.created_at))
    ).all()
    error_rows = db.execute(
        select(APIRequest.error_code, func.count(APIRequest.id))
        .where(*filters, APIRequest.error_code.is_not(None))
        .group_by(APIRequest.error_code)
        .order_by(func.count(APIRequest.id).desc())
    ).all()
    return {
        "total": int(total),
        "requests": [request_out(row) for row in rows],
        "by_model": [
            {
                "model_id": model_id,
                "requests": int(count),
                "successful": int(successful or 0),
                "average_latency_ms": round(float(latency or 0), 1),
                "total_tokens": token_rows.get(model_id, 0),
            }
            for model_id, count, successful, latency in model_rows
        ],
        "daily": [{"date": str(day), "requests": int(count)} for day, count in daily_rows],
        "errors": [{"error_code": code, "requests": int(count)} for code, count in error_rows],
    }
