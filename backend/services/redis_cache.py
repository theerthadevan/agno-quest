"""Optional Redis cache for session snapshots."""

from __future__ import annotations

import json
from typing import Optional

from backend.config import get_settings
from backend.models.game_types import GameState


_client = None


def _get_redis():
    global _client
    if _client is False:
        return None
    if _client is not None:
        return _client
    settings = get_settings()
    if not settings.redis_url:
        _client = False
        return None
    try:
        import redis

        _client = redis.Redis.from_url(settings.redis_url, decode_responses=True)
        _client.ping()
        return _client
    except Exception:
        _client = False
        return None


def cache_put(session_id: str, state: GameState) -> None:
    r = _get_redis()
    if not r:
        return
    settings = get_settings()
    key = f"dm:session:{session_id}"
    r.setex(key, settings.redis_ttl_seconds, state.model_dump_json())


def cache_get(session_id: str) -> Optional[GameState]:
    r = _get_redis()
    if not r:
        return None
    raw = r.get(f"dm:session:{session_id}")
    if not raw:
        return None
    return GameState.model_validate_json(raw)


def cache_delete(session_id: str) -> None:
    r = _get_redis()
    if r:
        r.delete(f"dm:session:{session_id}")
