"""Stateless public inference with shared, durable usage limits."""
import datetime as dt
import os

from fastapi import APIRouter, HTTPException
from groq import Groq, RateLimitError
from pydantic import BaseModel, Field
from sqlalchemy import Column, Integer, String
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from database import Base, SessionLocal
from minutes import Request, run_minutes

router = APIRouter(prefix="/api/guest")
LIMITS = {"text": 12, "audio": 6}


class GuestUsage(Base):
    __tablename__ = "guest_usage"
    bucket = Column(String(50), primary_key=True)
    used = Column(Integer, nullable=False)


def limit(kind):
    return max(0, min(LIMITS[kind], int(os.getenv(
        f"GUEST_{kind.upper()}_DAILY", str(LIMITS[kind])))))


def reserve(kind):
    """One transaction for both limits. Failure consumes no partial reservation."""
    if not os.getenv("GROQ_API_KEY") or not limit(kind):
        raise HTTPException(503, "Live trials are unavailable. Explore the sample meeting instead.")
    now = dt.datetime.now(dt.timezone.utc)
    with SessionLocal.begin() as db:
        insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
        for bucket, cap, wait in [
            (f"{kind}:{now:%Y%m%d}", limit(kind), "after midnight UTC"),
            (f"minute:{now:%Y%m%d%H%M}", 4, "in a minute"),
        ]:
            statement = insert(GuestUsage).values(bucket=bucket, used=1)
            statement = statement.on_conflict_do_update(
                index_elements=[GuestUsage.bucket],
                set_={"used": GuestUsage.used + 1},
                where=GuestUsage.used < cap,
            ).returning(GuestUsage.used)
            if db.execute(statement).scalar_one_or_none() is None:
                raise HTTPException(429, f"Shared trial limit reached. Try again {wait} or use the sample.")


class Trial(BaseModel):
    transcript: str = Field(min_length=1, max_length=3000, pattern=r"\S")
    question: str = Field(default="", max_length=300)


def infer(provider, system, message, schema):
    # No automatic retries or provider switching on the public path.
    with Groq(timeout=45, max_retries=0) as client:
        response = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b"),
            messages=[{"role": "system", "content": system},
                      {"role": "user", "content": message}],
            response_format={"type": "json_object"},
            max_tokens=1600,
            temperature=0,
        )
    return schema.model_validate_json(response.choices[0].message.content)


@router.post("/minutes")
def guest_minutes(payload: Trial):
    if len(payload.transcript.splitlines()) > 100:
        raise HTTPException(422, "Use at most 100 transcript lines in the trial.")
    reserve("text")
    try:
        # One section and at most one audit. Never writes a meeting or task.
        return run_minutes(payload.transcript, Request(
            provider="groq", question=payload.question.strip()), infer=infer)
    except HTTPException:
        raise
    except RateLimitError:
        raise HTTPException(429, "The AI provider is busy. Retry shortly.")
    except Exception:
        raise HTTPException(502, "Could not finish the trial. Try a shorter passage.")
