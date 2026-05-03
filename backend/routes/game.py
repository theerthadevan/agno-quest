"""Game API routes."""

from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.models.game_types import GameState
from backend.services import game_service

router = APIRouter(tags=["game"])

START_TURN = 1


class StartGameRequest(BaseModel):
    player_name: str = Field(default="Wanderer", min_length=1, max_length=64)


class StartGameResponse(BaseModel):
    session_id: str
    state: GameState
    turn: int = START_TURN
    narrative: str
    situation: str
    event: str
    prompt: str
    choices: list[str]
    suspicion: int


class ActionRequest(BaseModel):
    session_id: str
    action: str = Field(..., min_length=1, max_length=4000)


class ActionResponseModel(BaseModel):
    session_id: str
    turn: int
    narrative: str
    situation: str
    event: str
    prompt: str
    choices: list[str]
    suspicion: int
    state: GameState
    events: list[str] = Field(default_factory=list)
    trace: Optional[dict[str, Any]] = None


class StateResponse(BaseModel):
    session_id: str
    state: GameState


@router.post("/start-game", response_model=StartGameResponse)
def start_game(body: StartGameRequest):
    session_id, state, beat, choices, narrative, suspicion = game_service.create_session(
        body.player_name
    )
    return StartGameResponse(
        session_id=session_id,
        state=state,
        turn=START_TURN,
        narrative=narrative,
        situation=beat.situation,
        event=beat.event,
        prompt=beat.prompt,
        choices=choices,
        suspicion=suspicion,
    )


@router.post("/action", response_model=ActionResponseModel)
def take_action(body: ActionRequest):
    res = game_service.process_action(body.session_id, body.action)
    if not res:
        raise HTTPException(status_code=404, detail="Session not found")
    return ActionResponseModel(
        session_id=res.session_id,
        turn=res.turn,
        narrative=res.narrative,
        situation=res.situation,
        event=res.event,
        prompt=res.prompt,
        choices=res.choices,
        suspicion=res.suspicion,
        state=res.state,
        events=res.events,
        trace=res.trace,
    )


@router.get("/state", response_model=StateResponse)
def get_state(session_id: str):
    state = game_service.load_state(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Session not found")
    return StateResponse(session_id=session_id, state=state)
