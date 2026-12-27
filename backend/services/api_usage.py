"""Usage of the developer API (step 5.4): logging each call, and daily summaries for charts."""

import random
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from typing import AsyncContextManager
from zoneinfo import ZoneInfo

from sqlalchemy import case, delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import ApiKey, ApiRequest, TryOn, TryOnStatus
from db.session import session_factory

SessionScope = Callable[[], AsyncContextManager[AsyncSession]]


def get_usage_session_scope() -> SessionScope:
    """How the usage log opens a session (overridden in tests)."""
    return session_factory


async def record(
    scope: SessionScope,
    *,
    key: ApiKey,
    method: str,
    path: str,
    status_code: int,
    duration_ms: int,
) -> None:
    async with scope() as db:
        db.add(
            ApiRequest(
                user_id=key.user_id,
                api_key_id=key.id,
                method=method[:8],
                path=path[:200],
                status_code=status_code,
                duration_ms=max(0, duration_ms),
            )
        )
        # Housekeeping, about once per thousand calls: drop logs past retention.
        if random.random() < 0.001:
            cutoff = datetime.now(ZoneInfo("UTC")) - timedelta(days=settings.api_usage_retention_days)
            await db.execute(delete(ApiRequest).where(ApiRequest.created_at < cutoff))
        await db.commit()


@dataclass
class Period:
    first_day: date
    last_day: date
    start: datetime  # first_day's midnight in the usage time zone

    @property
    def days(self) -> list[date]:
        return [self.first_day + timedelta(days=i) for i in range((self.last_day - self.first_day).days + 1)]


def period(days: int, now: datetime | None = None) -> Period:
    tz = ZoneInfo(settings.usage_timezone)
    today = (now or datetime.now(tz)).astimezone(tz).date()
    first = today - timedelta(days=days - 1)
    return Period(first, today, datetime.combine(first, time.min, tzinfo=tz))


def _local_day(column):
    return func.date(func.timezone(settings.usage_timezone, column))


async def daily_usage(db: AsyncSession, user_id: uuid.UUID, p: Period, key_id: uuid.UUID | None = None) -> list[dict]:
    """One entry per day in the period: requests, errors (4xx/5xx), try-ons started over the
    API, and credits spent on them (try-ons not refunded)."""
    req_day = _local_day(ApiRequest.created_at).label("day")
    req_q = select(
        req_day,
        func.count().label("requests"),
        func.count().filter(ApiRequest.status_code >= 400).label("errors"),
    ).where(ApiRequest.user_id == user_id, ApiRequest.created_at >= p.start)
    if key_id:
        req_q = req_q.where(ApiRequest.api_key_id == key_id)
    requests = {row.day: row for row in await db.execute(req_q.group_by(req_day))}

    try_day = _local_day(TryOn.created_at).label("day")
    try_q = select(
        try_day,
        func.count().label("tryons"),
        func.count().filter(TryOn.status != TryOnStatus.FAILED).label("credits"),
    ).where(TryOn.user_id == user_id, TryOn.api_key_id.is_not(None), TryOn.created_at >= p.start)
    if key_id:
        try_q = try_q.where(TryOn.api_key_id == key_id)
    tryons = {row.day: row for row in await db.execute(try_q.group_by(try_day))}

    out = []
    for day in p.days:
        r, t = requests.get(day), tryons.get(day)
        out.append(
            {
                "date": day,
                "requests": r.requests if r else 0,
                "errors": r.errors if r else 0,
                "tryons": t.tryons if t else 0,
                "credits": t.credits if t else 0,
            }
        )
    return out


async def usage_by_key(db: AsyncSession, user_id: uuid.UUID, p: Period) -> list[dict]:
    """Every key with activity in the period, or still active: requests and try-ons each."""
    req = (
        select(ApiRequest.api_key_id, func.count().label("requests"))
        .where(ApiRequest.user_id == user_id, ApiRequest.created_at >= p.start)
        .group_by(ApiRequest.api_key_id)
        .subquery()
    )
    tri = (
        select(TryOn.api_key_id, func.count().label("tryons"))
        .where(TryOn.user_id == user_id, TryOn.api_key_id.is_not(None), TryOn.created_at >= p.start)
        .group_by(TryOn.api_key_id)
        .subquery()
    )
    rows = await db.execute(
        select(
            ApiKey,
            func.coalesce(req.c.requests, 0).label("requests"),
            func.coalesce(tri.c.tryons, 0).label("tryons"),
        )
        .outerjoin(req, req.c.api_key_id == ApiKey.id)
        .outerjoin(tri, tri.c.api_key_id == ApiKey.id)
        .where(
            ApiKey.user_id == user_id,
            (ApiKey.revoked_at.is_(None)) | (req.c.requests > 0) | (tri.c.tryons > 0),
        )
        .order_by(case((ApiKey.revoked_at.is_(None), 0), else_=1), ApiKey.created_at.desc())
    )
    return [
        {
            "id": key.id,
            "name": key.name,
            "start": key.start,
            "revoked": key.revoked_at is not None,
            "requests": requests,
            "tryons": tryons,
        }
        for key, requests, tryons in rows
    ]


async def recent_requests(
    db: AsyncSession, user_id: uuid.UUID, *, limit: int, key_id: uuid.UUID | None = None
) -> list[tuple[ApiRequest, str]]:
    query = (
        select(ApiRequest, ApiKey.name)
        .join(ApiKey, ApiKey.id == ApiRequest.api_key_id)
        .where(ApiRequest.user_id == user_id)
        .order_by(ApiRequest.created_at.desc(), ApiRequest.id.desc())
        .limit(limit)
    )
    if key_id:
        query = query.where(ApiRequest.api_key_id == key_id)
    return [(row[0], row[1]) for row in await db.execute(query)]
