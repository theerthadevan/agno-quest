"""Multi-agent narrative pipeline (Memory → World → NPC → Rules → GameMaster)."""

from __future__ import annotations

from typing import Any, Dict, Optional, Tuple

from agno.agent import Agent

from backend.agents.factory import build_chat_model, make_agent, run_structured
from backend.agents import fallback
from backend.config import Settings, get_settings
from backend.models.game_types import (
    GameMasterOutput,
    GameState,
    MemoryAgentOutput,
    NPCAgentOutput,
    RuleEngineOutput,
    WorldAgentOutput,
)


def _state_snapshot(state: GameState) -> str:
    return state.model_dump_json(indent=2)


def _use_llm(settings: Settings) -> bool:
    if settings.use_fallback_agents:
        return False
    return build_chat_model(settings) is not None


def _memory_agent(model) -> Agent:
    return make_agent(
        name="MemoryAgent",
        model=model,
        instructions=[
            "You are the MemoryAgent in a dark-fantasy RPG engine.",
            "From the given JSON game state and user action, extract durable story memory.",
            "Be concise; no purple prose. Output must match the schema exactly.",
        ],
    )


def _world_agent(model) -> Agent:
    return make_agent(
        name="WorldAgent",
        model=model,
        instructions=[
            "You are the WorldAgent. Ground the scene in the current location and time.",
            "Use only facts implied by the JSON; invent minor sensory detail, not plot twists.",
            "List present_npc_ids as ids of NPCs that plausibly share the location.",
        ],
    )


def _npc_agent(model) -> Agent:
    return make_agent(
        name="NPCAgent",
        model=model,
        instructions=[
            "You are the NPCAgent. For each present NPC, give reaction and one spoken line.",
            "Disposition_delta is -3..3 based on how the action affects trust or fear.",
        ],
    )


def _rule_agent(model) -> Agent:
    return make_agent(
        name="RuleEngineAgent",
        model=model,
        instructions=[
            "You are the RuleEngineAgent. Judge the action plausibility and risk.",
            "success_probability in [0,1]. roll_outcome: success | partial | failure.",
            "mechanical_consequences: 1-3 short system-style notes (wounds, noise, time).",
        ],
    )


def _gm_agent(model) -> Agent:
    return make_agent(
        name="GameMasterAgent",
        model=model,
        instructions=[
            "You are the GameMasterAgent. Output structured JSON only.",
            "situation: sensory grounding and immediate context (2-4 sentences).",
            "event: what happens because of the player's action and the rules outcome (2-4 sentences).",
            "prompt: a sharp hook or question ending the beat (one sentence).",
            "narrative: optional; leave empty if situation+event+prompt cover it.",
            "choices: exactly 3 to 5 DISTINCT imperative player options (full sentences). No numbering.",
            "suspicion: integer 0-100 reflecting watchfulness, danger, or social tension after this beat.",
            "Respect roll_outcome. new_location_id only if movement is clearly intended and valid.",
            "inventory_add / inventory_remove only if strongly implied.",
            "npc_relationship_changes: npc_id -> delta.",
            "Second person present tense. No meta commentary.",
        ],
    )


def run_pipeline(
    state: GameState, user_action: str, turn: int, settings: Optional[Settings] = None
) -> Tuple[GameMasterOutput, Dict[str, Any]]:
    settings = settings or get_settings()
    model = build_chat_model(settings)
    trace: Dict[str, Any] = {"turn": turn, "llm": _use_llm(settings)}

    if not model:
        mem = fallback.run_memory_fallback(state, user_action)
        world = fallback.run_world_fallback(state, user_action)
        npcs = fallback.run_npc_fallback(state, world, user_action)
        rules = fallback.run_rules_fallback(state, user_action)
        gm = fallback.run_game_master_fallback(state, user_action, mem, world, npcs, rules)
        trace.update(
            {
                "memory": mem.model_dump(),
                "world": world.model_dump(),
                "npcs": npcs.model_dump(),
                "rules": rules.model_dump(),
            }
        )
        return gm, trace

    prompt_base = f"USER_ACTION (turn {turn}):\n{user_action}\n\nGAME_STATE_JSON:\n{_state_snapshot(state)}"

    mem = run_structured(
        _memory_agent(model),
        prompt_base,
        MemoryAgentOutput,
    )
    world = run_structured(
        _world_agent(model),
        prompt_base + f"\n\nMEMORY_AGENT:\n{mem.model_dump_json()}",
        WorldAgentOutput,
    )
    npcs = run_structured(
        _npc_agent(model),
        prompt_base
        + f"\n\nMEMORY_AGENT:\n{mem.model_dump_json()}\n\nWORLD_AGENT:\n{world.model_dump_json()}",
        NPCAgentOutput,
    )
    rules = run_structured(
        _rule_agent(model),
        prompt_base
        + f"\n\nWORLD_AGENT:\n{world.model_dump_json()}\n\nNPC_AGENT:\n{npcs.model_dump_json()}",
        RuleEngineOutput,
    )
    gm_prompt = f"""Compose the next beat.

{prompt_base}

MEMORY_AGENT:
{mem.model_dump_json(indent=2)}

WORLD_AGENT:
{world.model_dump_json(indent=2)}

NPC_AGENT:
{npcs.model_dump_json(indent=2)}

RULE_ENGINE:
{rules.model_dump_json(indent=2)}

Valid location ids: {list(state.world.locations.keys())}
Valid connections from current location: {state.world.locations[state.world.current_location_id].connections}
"""
    gm = run_structured(_gm_agent(model), gm_prompt, GameMasterOutput)
    gm = fallback.finalize_gm_output(gm, state, world, rules, user_action)
    trace.update(
        {
            "memory": mem.model_dump(),
            "world": world.model_dump(),
            "npcs": npcs.model_dump(),
            "rules": rules.model_dump(),
        }
    )
    return gm, trace
