"""Procedural initial world — no fixed story text; structure only."""

from __future__ import annotations

import uuid

from backend.models.game_types import GameState, Location, NPC, Player, WorldState


def _lid(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def create_initial_game(player_name: str) -> GameState:
    loc_gate = _lid("loc")
    loc_court = _lid("loc")
    loc_throne = _lid("loc")
    loc_cellar = _lid("loc")
    loc_forest = _lid("loc")

    locations = {
        loc_forest: Location(
            id=loc_forest,
            name="Whispering Forest Edge",
            description=(
                "Ancient pines exhale mist; a dirt track leads toward heavy walls "
                "and watchfires in the distance."
            ),
            connections=[loc_gate],
            tags=["outdoors", "wild", "approach"],
        ),
        loc_gate: Location(
            id=loc_gate,
            name="Castle Ironbloom — Outer Gate",
            description=(
                "Iron scales the oak doors; torchlight slices rain; the gatehouse "
                "smells of oil and suspicion."
            ),
            connections=[loc_forest, loc_court],
            tags=["fortification", "guarded"],
        ),
        loc_court: Location(
            id=loc_court,
            name="Courtyard of Echoes",
            description=(
                "Cobblestones steam after rain; archways lead deeper; servants hurry "
                "with covered lanterns."
            ),
            connections=[loc_gate, loc_throne, loc_cellar],
            tags=["open", "public"],
        ),
        loc_throne: Location(
            id=loc_throne,
            name="Hall of the Raven Mantle",
            description=(
                "Banners drink the wind; a cracked throne watches every motion; "
                "whispers cling to the columns."
            ),
            connections=[loc_court],
            tags=["political", "haunted"],
        ),
        loc_cellar: Location(
            id=loc_cellar,
            name="Vault Under the Keep",
            description=(
                "Chains breathe rust; old wine sleeps beside older secrets; "
                "air tastes of wet stone and ink."
            ),
            connections=[loc_court],
            tags=["underground", "secret"],
        ),
    }

    n_guard = _lid("npc")
    n_chamber = _lid("npc")
    n_spy = _lid("npc")

    npcs = {
        n_guard: NPC(
            id=n_guard,
            name="Marcus Ironwatch",
            role="Gate Captain",
            location_id=loc_gate,
            traits=["disciplined", "suspicious", "duty-bound"],
            relationship=5,
            mood="alert",
        ),
        n_chamber: NPC(
            id=n_chamber,
            name="Elara Venn",
            role="Chamberlain",
            location_id=loc_court,
            traits=["polished", "observant", "political"],
            relationship=0,
            mood="composed",
        ),
        n_spy: NPC(
            id=n_spy,
            name="Vex Noct",
            role="Court Informant",
            location_id=loc_cellar,
            traits=["quiet", "calculating", "loyal-to-gold"],
            relationship=-5,
            mood="patient",
        ),
    }

    world = WorldState(
        locations=locations,
        current_location_id=loc_forest,
        time_of_day="late evening",
        weather="light rain",
        global_conditions=["rumors of unrest in the capital"],
        active_quest_flags={"entered_castle": False, "met_spy": False},
    )

    player = Player(
        name=player_name or "Wanderer",
        hp=10,
        max_hp=10,
        gold=12,
        inventory=["travel cloak", "iron key (unmarked)", "flint and tinder"],
    )

    return GameState(player=player, world=world, npcs=npcs, memory_log=[], last_narrative="")
