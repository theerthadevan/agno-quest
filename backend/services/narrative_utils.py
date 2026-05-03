"""Intro beat and choice helpers."""

from __future__ import annotations

from typing import List, Tuple

from backend.models.game_types import GameState, NarrativeBeat


def join_beat(beat: NarrativeBeat) -> str:
    parts = [beat.situation.strip(), beat.event.strip(), beat.prompt.strip()]
    return "\n\n".join(p for p in parts if p)


def intro_beat_and_choices(state: GameState) -> Tuple[NarrativeBeat, List[str], int]:
    loc = state.world.locations[state.world.current_location_id]
    beat = NarrativeBeat(
        situation=(
            f"{state.world.time_of_day.capitalize()}, {state.world.weather}. "
            f"You stand at {loc.name} — {loc.description}"
        ),
        event="The path ahead smells of wet iron and old smoke. Nothing has challenged you — yet.",
        prompt="How do you proceed?",
    )
    choices = [
        "Take the clearest path toward the castle.",
        "Scan the treeline and ground for signs of riders or patrols.",
        "Rest briefly, steady your breath, and listen.",
        "Pat your pack and review what you carry before moving.",
        "Call out — a measured hail to announce yourself.",
    ]
    suspicion = 18
    return beat, choices, suspicion
