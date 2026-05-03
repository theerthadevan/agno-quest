"""Pydantic models for game domain and agent structured I/O."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class Player(BaseModel):
    name: str
    hp: int = 10
    max_hp: int = 10
    gold: int = 0
    stats: Dict[str, int] = Field(
        default_factory=lambda: {"courage": 5, "cunning": 5, "luck": 5}
    )
    inventory: List[str] = Field(default_factory=list)


class Location(BaseModel):
    id: str
    name: str
    description: str
    connections: List[str] = Field(default_factory=list)
    tags: List[str] = Field(default_factory=list)


class WorldState(BaseModel):
    locations: Dict[str, Location]
    current_location_id: str
    time_of_day: str = "dusk"
    weather: str = "clear"
    global_conditions: List[str] = Field(default_factory=list)
    active_quest_flags: Dict[str, bool] = Field(default_factory=dict)


class NPC(BaseModel):
    id: str
    name: str
    role: str
    location_id: str
    traits: List[str]
    relationship: int = 0
    mood: str = "neutral"
    memory_snippets: List[str] = Field(default_factory=list)


class MemoryEntry(BaseModel):
    turn: int
    summary: str
    action_type: str = "other"


class GameState(BaseModel):
    player: Player
    world: WorldState
    npcs: Dict[str, NPC]
    memory_log: List[MemoryEntry] = Field(default_factory=list)
    last_narrative: str = ""
    suspicion: int = Field(
        15,
        ge=0,
        le=100,
        description="Ambient watchfulness / danger pressure for HUD.",
    )


class NarrativeBeat(BaseModel):
    situation: str = Field(..., description="Immediate scene and sensory grounding.")
    event: str = Field(..., description="What just happened or crystallized from the action.")
    prompt: str = Field(..., description="Direct question or tension hook for the player.")


# --- Agent structured outputs ---


class MemoryAgentOutput(BaseModel):
    salient_memories: List[str] = Field(
        ..., description="Short bullets the GM must respect"
    )
    inventory_summary: str
    relationship_notes: List[str]
    story_progression_note: str


class WorldAgentOutput(BaseModel):
    location_name: str
    location_description: str
    environmental_factors: List[str]
    active_threats: List[str]
    time_context: str
    present_npc_ids: List[str] = Field(
        default_factory=list,
        description="NPC ids believed present at the scene",
    )


class NPCReaction(BaseModel):
    npc_id: str
    npc_name: str
    reaction: str
    dialogue_line: str
    disposition_delta: int = Field(
        0, ge=-3, le=3, description="Change in relationship toward player"
    )


class NPCAgentOutput(BaseModel):
    reactions: List[NPCReaction] = Field(default_factory=list)


class RuleEngineOutput(BaseModel):
    action_type: str
    success_probability: float = Field(..., ge=0.0, le=1.0)
    roll_outcome: str
    mechanical_consequences: List[str]
    flags_triggered: List[str] = Field(default_factory=list)


class GameMasterOutput(BaseModel):
    situation: str = ""
    event: str = ""
    prompt: str = ""
    narrative: str = ""
    choices: List[str] = Field(
        default_factory=list,
        description="Three to five distinct player-facing options.",
    )
    suspicion: int = Field(
        25,
        ge=0,
        le=100,
        description="Risk / watchfulness after this beat.",
    )
    events: List[str] = Field(default_factory=list)
    mood: str = "tense"
    new_location_id: Optional[str] = None
    inventory_add: List[str] = Field(default_factory=list)
    inventory_remove: List[str] = Field(default_factory=list)
    npc_relationship_changes: Dict[str, int] = Field(default_factory=dict)
    world_flag_updates: Dict[str, bool] = Field(default_factory=dict)
    advance_time: bool = False

    def joined_narrative(self) -> str:
        if self.narrative.strip():
            return self.narrative.strip()
        return "\n\n".join(
            p.strip() for p in (self.situation, self.event, self.prompt) if p.strip()
        )


class PipelineTrace(BaseModel):
    memory: MemoryAgentOutput
    world: WorldAgentOutput
    npcs: NPCAgentOutput
    rules: RuleEngineOutput
    gm: GameMasterOutput


class ActionResponse(BaseModel):
    session_id: str
    turn: int
    narrative: str
    situation: str
    event: str
    prompt: str
    choices: List[str]
    suspicion: int
    state: GameState
    events: List[str]
    trace: Optional[Dict[str, Any]] = None
