"""Merge pipeline outputs into authoritative GameState."""

from __future__ import annotations

from backend.models.game_types import GameMasterOutput, GameState, MemoryEntry


def apply_game_master(state: GameState, gm: GameMasterOutput, user_action: str, turn: int) -> GameState:
    s = state.model_copy(deep=True)

    if gm.new_location_id and gm.new_location_id in s.world.locations:
        cur = s.world.current_location_id
        allowed = s.world.locations[cur].connections
        if gm.new_location_id == cur or gm.new_location_id in allowed:
            s.world.current_location_id = gm.new_location_id

    for item in gm.inventory_add:
        if item and item not in s.player.inventory:
            s.player.inventory.append(item)
    for item in gm.inventory_remove:
        if item in s.player.inventory:
            s.player.inventory.remove(item)

    for nid, delta in gm.npc_relationship_changes.items():
        if nid in s.npcs:
            n = s.npcs[nid]
            n.relationship = max(-100, min(100, n.relationship + delta))

    for k, v in gm.world_flag_updates.items():
        s.world.active_quest_flags[k] = v

    if gm.advance_time:
        order = ["dawn", "morning", "noon", "afternoon", "dusk", "night", "midnight", "late evening"]
        t = s.world.time_of_day.lower()
        if t in order:
            idx = (order.index(t) + 1) % len(order)
            s.world.time_of_day = order[idx]
        else:
            s.world.time_of_day = "night"

    text = gm.joined_narrative()
    summary = text.replace("\n", " ")[:280]
    s.memory_log.append(
        MemoryEntry(turn=turn, summary=summary or user_action[:120], action_type=gm.mood)
    )
    s.last_narrative = text
    s.suspicion = gm.suspicion
    return s
