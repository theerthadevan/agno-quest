"""Game session lifecycle and action handling."""

from __future__ import annotations

import uuid
from typing import Optional, Tuple

from backend.agents.pipeline import run_pipeline
from backend.models.database import ActionLogRow, GameSessionRow, session_scope
from backend.models.game_types import ActionResponse, GameState, NarrativeBeat
from backend.services import redis_cache
from backend.services.narrative_utils import intro_beat_and_choices, join_beat
from backend.services.state_apply import apply_game_master
from backend.services.world_gen import create_initial_game


def create_session(
    player_name: str,
) -> Tuple[str, GameState, NarrativeBeat, list[str], str, int]:
    session_id = str(uuid.uuid4())
    state = create_initial_game(player_name)
    beat, choices, suspicion = intro_beat_and_choices(state)
    state.suspicion = suspicion
    opening = join_beat(beat)
    state.last_narrative = opening
    with session_scope() as db:
        row = GameSessionRow(id=session_id, player_name=player_name, state_json=state.model_dump())
        db.add(row)
    redis_cache.cache_put(session_id, state)
    return session_id, state, beat, choices, opening, suspicion


def load_state(session_id: str) -> Optional[GameState]:
    cached = redis_cache.cache_get(session_id)
    if cached:
        return cached
    with session_scope() as db:
        row = db.get(GameSessionRow, session_id)
        if not row:
            return None
        return GameState.model_validate(row.state_json)


def save_state(session_id: str, state: GameState) -> None:
    with session_scope() as db:
        row = db.get(GameSessionRow, session_id)
        if row:
            row.state_json = state.model_dump()
    redis_cache.cache_put(session_id, state)


def process_action(session_id: str, user_action: str) -> Optional[ActionResponse]:
    state = load_state(session_id)
    if not state:
        return None
    turn = len(state.memory_log) + 1
    gm, trace = run_pipeline(state, user_action, turn)
    new_state = apply_game_master(state, gm, user_action, turn)

    with session_scope() as db:
        row = db.get(GameSessionRow, session_id)
        if row:
            row.state_json = new_state.model_dump()
        log = ActionLogRow(
            session_id=session_id,
            turn=turn,
            user_action=user_action,
            narrative=gm.joined_narrative(),
            trace_json=trace,
        )
        db.add(log)

    redis_cache.cache_put(session_id, new_state)

    joined = gm.joined_narrative()
    return ActionResponse(
        session_id=session_id,
        turn=len(new_state.memory_log) + 1,
        narrative=joined,
        situation=gm.situation,
        event=gm.event,
        prompt=gm.prompt,
        choices=gm.choices,
        suspicion=gm.suspicion,
        state=new_state,
        events=gm.events,
        trace=trace,
    )
