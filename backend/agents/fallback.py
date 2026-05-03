"""Deterministic agent substitutes when no LLM is configured."""

from __future__ import annotations

import hashlib
import random
from typing import List

from backend.models.game_types import (
    GameState,
    GameMasterOutput,
    MemoryAgentOutput,
    NPC,
    NPCAgentOutput,
    NPCReaction,
    RuleEngineOutput,
    WorldAgentOutput,
)

_KW = {
    "sneak": ("stealth", "shadow", "quiet", "crawl", "slip", "infiltrate"),
    "combat": ("attack", "strike", "fight", "draw", "blade", "punch", "fire"),
    "social": ("talk", "ask", "persuade", "charm", "bribe", "lie", "negotiate"),
    "move": ("go", "walk", "run", "enter", "leave", "climb", "descend", "head"),
    "search": ("search", "inspect", "look", "examine", "listen", "listen", "feel"),
    "magic": ("spell", "chant", "arcane", "ritual", "curse"),
}


def _normalize(action: str) -> str:
    return action.lower()


def _pick_categories(action: str) -> List[str]:
    a = _normalize(action)
    cats = []
    for cat, words in _KW.items():
        if any(w in a for w in words):
            cats.append(cat)
    return cats or ["explore"]


def _stable_roll(action: str, salt: str) -> float:
    h = hashlib.sha256(f"{salt}:{action}".encode()).hexdigest()
    return int(h[:8], 16) / 0xFFFFFFFF


def run_memory_fallback(state: GameState, user_action: str) -> MemoryAgentOutput:
    recent = state.memory_log[-5:] if state.memory_log else []
    salient = [m.summary for m in recent] or ["The road opened before you, unread."]
    rel_notes = [
        f"{n.name}: {n.relationship} ({n.mood})"
        for n in state.npcs.values()
        if abs(n.relationship) >= 5 or n.mood != "neutral"
    ]
    if not rel_notes:
        rel_notes = ["No strong bonds yet — only strangers and smoke."]
    inv = ", ".join(state.player.inventory) if state.player.inventory else "empty hands"
    return MemoryAgentOutput(
        salient_memories=salient[-3:],
        inventory_summary=inv,
        relationship_notes=rel_notes[:5],
        story_progression_note="Pressure mounts near the castle; choices will echo.",
    )


def run_world_fallback(state: GameState, user_action: str) -> WorldAgentOutput:
    loc = state.world.locations[state.world.current_location_id]
    present = [n for n in state.npcs.values() if n.location_id == loc.id]
    threats = []
    if "guarded" in loc.tags or "fortification" in loc.tags:
        threats.append("Watchful eyes weigh each gesture.")
    if state.world.weather:
        threats.append(f"Weather: {state.world.weather}")
    env = [f"{state.world.time_of_day}, {state.world.weather}"]
    env.extend(state.world.global_conditions[:2])
    return WorldAgentOutput(
        location_name=loc.name,
        location_description=loc.description,
        environmental_factors=env,
        active_threats=threats or ["Nothing leaps forth — yet."],
        time_context=f"{state.world.time_of_day} — lamps hiss where stone remembers older wars.",
        present_npc_ids=[p.id for p in present],
    )


def _npc_line(npc: NPC, categories: List[str], roll: float) -> NPCReaction:
    mood = npc.mood
    if "combat" in categories and npc.role.lower().startswith("gate"):
        dialogue = '"Halt! Steel answers steel here!"'
        delta = -2 if roll < 0.5 else -1
    elif "sneak" in categories:
        dialogue = '"Did something move, or was it rain?"'
        delta = 1 if roll > 0.6 else 0
    elif "social" in categories:
        dialogue = f'"Speak plainly, traveler. The court hungers for truth."'
        delta = 1
    else:
        lines = [
            f'{npc.name.split()[0]} watches you with {npc.traits[0]} patience.',
            f'A faint nod — {npc.role.lower()} business continues.',
            f'{npc.name} mutters about {npc.traits[-1]} habits in strangers.',
        ]
        dialogue = random.choice(lines)
        delta = 0
    return NPCReaction(
        npc_id=npc.id,
        npc_name=npc.name,
        reaction=f"{mood.capitalize()} scrutiny follows your move.",
        dialogue_line=dialogue,
        disposition_delta=delta,
    )


def run_npc_fallback(state: GameState, world_out: WorldAgentOutput, user_action: str) -> NPCAgentOutput:
    reactions: List[NPCReaction] = []
    cats = _pick_categories(user_action)
    for nid in world_out.present_npc_ids:
        npc = state.npcs.get(nid)
        if not npc:
            continue
        roll = _stable_roll(user_action, nid)
        reactions.append(_npc_line(npc, cats, roll))
    return NPCAgentOutput(reactions=reactions)


def run_rules_fallback(state: GameState, user_action: str) -> RuleEngineOutput:
    cats = _pick_categories(user_action)
    base = 0.55
    if "sneak" in cats:
        base = 0.62
    if "combat" in cats:
        base = 0.45
    if "social" in cats:
        base = 0.58
    roll = _stable_roll(user_action, "rules")
    success_p = min(0.92, max(0.12, base + (roll - 0.5) * 0.2))
    outcome = "success"
    if roll > success_p + 0.15:
        outcome = "failure"
    elif abs(roll - success_p) < 0.1:
        outcome = "partial"
    mech = []
    flags = []
    if outcome == "success":
        mech.append("You retain initiative; the scene bends toward your intent.")
    elif outcome == "partial":
        mech.append("A costly edge — benefit tangled with complication.")
    else:
        mech.append("Fortune hesitates; expose a vulnerability or pay in time.")
    if "sneak" in cats and outcome != "failure":
        flags.append("stealth_attention")
    return RuleEngineOutput(
        action_type=cats[0],
        success_probability=round(success_p, 3),
        roll_outcome=outcome,
        mechanical_consequences=mech,
        flags_triggered=flags,
    )


def _compute_suspicion(
    state: GameState, world: WorldAgentOutput, rules: RuleEngineOutput
) -> int:
    loc = state.world.locations[state.world.current_location_id]
    pressure = int((1.0 - rules.success_probability) * 52)
    for tag in loc.tags:
        if tag in ("fortification", "guarded"):
            pressure += 14
        if tag == "political":
            pressure += 6
    if rules.roll_outcome == "failure":
        pressure += 22
    elif rules.roll_outcome == "partial":
        pressure += 10
    pressure += min(18, len(world.active_threats) * 5)
    blended = (pressure + state.suspicion) // 2
    return min(100, max(8, blended))


def _build_fallback_choices(
    state: GameState,
    world: WorldAgentOutput,
    rules: RuleEngineOutput,
    user_action: str,
) -> List[str]:
    loc = state.world.locations[state.world.current_location_id]
    opts: List[str] = []
    roll = _stable_roll(user_action, "choices")

    for cid in loc.connections[:2]:
        nl = state.world.locations[cid]
        opts.append(f"Move toward {nl.name}.")

    if world.present_npc_ids:
        npc = state.npcs[world.present_npc_ids[0]]
        opts.append(f"Address {npc.name.split()[0]} directly.")

    opts.extend(
        [
            "Stay low and watch how the scene shifts.",
            "Search for leverage — an object, angle, or opening.",
            "Force the moment: act bold or rash before doubt wins.",
        ]
    )

    if rules.roll_outcome != "failure":
        opts.append("Press whatever advantage the outcome grants you.")

    # Stable variety without pure randomness
    opts = list(dict.fromkeys(opts))
    if len(opts) > 5:
        start = int(roll * max(1, len(opts) - 5))
        opts = opts[start : start + 5]
    while len(opts) < 3:
        opts.append("Hold still and let instinct catch up.")
    return opts[:5]


def run_game_master_fallback(
    state: GameState,
    user_action: str,
    mem: MemoryAgentOutput,
    world: WorldAgentOutput,
    npcs: NPCAgentOutput,
    rules: RuleEngineOutput,
) -> GameMasterOutput:
    loc = state.world.locations[state.world.current_location_id]
    situation = (
        f"{world.time_context} At {world.location_name}: {world.location_description[:160]}…"
    )

    event_lines: List[str] = [f"Your play: «{user_action.strip()}»."]
    if npcs.reactions:
        for r in npcs.reactions[:2]:
            event_lines.append(f"{r.npc_name}: {r.dialogue_line}")
    event_lines.append(
        f"The outcome leans {rules.roll_outcome} (chance was ≈{rules.success_probability:.2f})."
    )
    event = " ".join(event_lines)

    prompt = "What is your next move?"

    events = []
    if rules.roll_outcome == "failure":
        events.append("Setback: vigil tightens or time erodes your edge.")
    elif rules.roll_outcome == "partial":
        events.append("Mixed success: you gain ground but leave a thread exposed.")

    cats = _pick_categories(user_action)
    inv_add: List[str] = []
    inv_remove: List[str] = []
    new_loc: str | None = None
    rel_changes: dict[str, int] = {}

    for r in npcs.reactions:
        rel_changes[r.npc_id] = r.disposition_delta

    loc_obj = state.world.locations[state.world.current_location_id]
    if "move" in cats:
        conns = loc_obj.connections
        if conns:
            choice = conns[int(_stable_roll(user_action, "move") * len(conns)) % len(conns)]
            new_loc = choice
            events.append("Position shifts — new sightlines open.")

    if "search" in cats and rules.roll_outcome != "failure":
        finds = ["silver needle", "folded map fragment", "iron nail warm to touch"]
        inv_add.append(finds[int(_stable_roll(user_action, "loot") * len(finds)) % len(finds)])

    mood = "eerie"
    if "combat" in cats:
        mood = "violent"
    elif "social" in cats:
        mood = "intrigue"

    choices = _build_fallback_choices(state, world, rules, user_action)
    suspicion = _compute_suspicion(state, world, rules)
    narrative = "\n\n".join([situation, event, prompt])

    return GameMasterOutput(
        situation=situation,
        event=event,
        prompt=prompt,
        narrative=narrative,
        choices=choices,
        suspicion=suspicion,
        events=events,
        mood=mood,
        new_location_id=new_loc,
        inventory_add=inv_add,
        inventory_remove=inv_remove,
        npc_relationship_changes=rel_changes,
        world_flag_updates=_castle_flag(state, new_loc),
        advance_time=False,
    )


def _castle_flag(state: GameState, new_loc: str | None) -> dict[str, bool]:
    if not new_loc or new_loc not in state.world.locations:
        return {}
    name = state.world.locations[new_loc].name.lower()
    if "castle" in name or "gate" in name:
        return {"entered_castle": True}
    return {}


def finalize_gm_output(
    gm: GameMasterOutput,
    state: GameState,
    world: WorldAgentOutput,
    rules: RuleEngineOutput,
    user_action: str,
) -> GameMasterOutput:
    """Normalize LLM output: three-beat narrative, choice count, suspicion blend."""
    raw = (gm.narrative or "").strip()
    sit = gm.situation.strip()
    evt = gm.event.strip()
    pr = gm.prompt.strip()

    if not sit and raw:
        parts = [p.strip() for p in raw.split("\n\n") if p.strip()]
        if len(parts) >= 3:
            sit, evt, pr = parts[0], parts[1], parts[2]
        elif len(parts) == 2:
            sit, evt, pr = parts[0], parts[1], "What do you do?"
        elif len(parts) == 1:
            sit, evt, pr = parts[0], "The beat resolves — for now.", "What do you do?"

    ch = [c.strip() for c in gm.choices if c.strip()]
    if len(ch) < 3:
        for extra in _build_fallback_choices(state, world, rules, user_action):
            if extra not in ch:
                ch.append(extra)
            if len(ch) >= 5:
                break
    while len(ch) < 3:
        ch.append("Hold your ground and reassess.")
    ch = ch[:5]

    computed = _compute_suspicion(state, world, rules)
    blended = int(round((gm.suspicion + computed) / 2))
    suspicion = min(100, max(0, blended))

    joined = "\n\n".join(p for p in (sit, evt, pr) if p)
    return gm.model_copy(
        update={
            "situation": sit,
            "event": evt,
            "prompt": pr,
            "narrative": joined,
            "choices": ch,
            "suspicion": suspicion,
        }
    )
