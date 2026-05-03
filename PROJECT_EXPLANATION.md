# Project explanation — AI Dungeon Master (learning guide)

This document describes **how the current codebase actually works**. It is aimed at beginners who can read code but want a map of the system before diving into files.

---

## 1. High-level overview

### What this project does

**AI Dungeon Master** is a **web application** with:

- A **Python backend** (FastAPI) that stores game sessions in **SQLite**, optionally caches them in **Redis**, and runs a **multi-step “agent pipeline”** using the **Agno** library to produce the next story beat.
- A **React frontend** (Vite + Tailwind + Zustand) that presents the story as a **game-like UI**: scene text, **choice buttons**, a HUD (location, inventory, NPCs), and optional custom text actions.

### How it behaves like a game (not a chatbot)

- The UI is built around **choices** (`ChoicePanel`) and a **structured scene** (`StoryPanel`), not a free-form chat transcript with alternating “user” / “assistant” bubbles.
- Each turn, the backend returns **suggested next actions** (`choices`) plus **narrative fields** (`situation`, `event`, `prompt`, etc.) so the player **picks what to do next** instead of holding an open-ended conversation.
- **Game state** (player, world, NPCs, memory log, suspicion) lives in a single **`GameState`** object that is updated after each action and sent back to the client.

### Core idea

1. **Session**: User starts a game → server creates a **session id** and initial **world** (procedural locations/NPCs in `world_gen.py`).
2. **Action loop**: User selects or types an **action string** → backend runs **agents** (or **fallback logic** if no LLM) → produces **`GameMasterOutput`** → **merges** into **`GameState`** → returns JSON → frontend **updates Zustand** and re-renders.

---

## 2. End-to-end flow (when the user takes an action)

Below is the path from **click** to **new screen**, tied to real modules.

### Step 1 — Frontend: user acts

1. The player clicks a **choice card** in `frontend/src/components/ChoicePanel.tsx` (or submits **custom text** from `CustomActionField.tsx`).
2. Both call **`sendAction(trimmedString)`** from `frontend/src/store/gameStore.ts`.
3. The store sets **`loading: true`** (the UI shows a “Thinking…” overlay in `ChoicePanel`).
4. The store issues **`fetch(`${apiBase}/action`, …)`** with JSON body `{ session_id, action }`.  
   - In local dev, `apiBase` is usually empty and **Vite proxies** `/action` to the backend (`frontend/vite.config.ts`).

### Step 2 — Which API is called

- **`POST /action`** — defined in `backend/routes/game.py`, handled by `take_action()`, which calls `game_service.process_action(session_id, action)`.

### Step 3 — Backend: load session and run pipeline

File: `backend/services/game_service.py` → **`process_action`**.

1. **`load_state(session_id)`** — tries **Redis** (`redis_cache`) then **SQLite** (`GameSessionRow.state_json`) to rebuild a **`GameState`** object.
2. Computes **`turn = len(state.memory_log) + 1`** (pipeline turn index).
3. Calls **`run_pipeline(state, user_action, turn)`** from `backend/agents/pipeline.py`.
4. Calls **`apply_game_master(state, gm, user_action, turn)`** from `backend/services/state_apply.py` to merge the Game Master output into a **new** `GameState`.
5. **Writes** updated state to the DB, appends an **`ActionLogRow`** (including optional **`trace_json`**), updates Redis cache.
6. Builds **`ActionResponse`** (narrative slices, choices, suspicion, events, trace) and returns it to the route.

### Step 4 — Agents / functions triggered inside `run_pipeline`

File: `backend/agents/pipeline.py`.

- **`build_chat_model(settings)`** (`backend/agents/factory.py`) returns either:
  - **`None`** → **no LLM** → entire pipeline uses **`backend/agents/fallback.py`** (pure Python).
  - A **chat model** → **OpenAI** (`OpenAIChat`) or **Ollama** (`Ollama`), depending on `backend/config.py` / environment variables.

**If model is `None` (fallback path):**

1. `fallback.run_memory_fallback` → `MemoryAgentOutput`
2. `fallback.run_world_fallback` → `WorldAgentOutput`
3. `fallback.run_npc_fallback` → `NPCAgentOutput`
4. `fallback.run_rules_fallback` → `RuleEngineOutput`
5. `fallback.run_game_master_fallback` → `GameMasterOutput`

**If model exists (LLM path):**

1. **`run_structured(_memory_agent(model), prompt_base, MemoryAgentOutput)`**
2. **`run_structured(_world_agent(model), … MemoryAgentOutput …, WorldAgentOutput)`**
3. **`run_structured(_npc_agent(model), …, NPCAgentOutput)`**
4. **`run_structured(_rule_agent(model), …, RuleEngineOutput)`**
5. **`run_structured(_gm_agent(model), gm_prompt, GameMasterOutput)`**
6. **`fallback.finalize_gm_output(...)`** — normalizes choices and suspicion after the Game Master runs.

Each **`run_structured`** calls **`Agent.run(prompt, output_schema=PydanticModel)`** and validates the result (`factory.py`).

### Step 5 — How data flows between agents

- **Input** to the pipeline always includes the full **`GameState`** as JSON (`_state_snapshot`) plus the **user’s action string**.
- Early agents see **`prompt_base`**; later agents see **previous agents’ JSON** appended to the prompt (a linear chain, not a chat history).
- The **Game Master** receives **all prior structured outputs** plus valid **location ids** and **connections** so movement stays consistent with the graph.

### Step 6 — How the response is built

- **`GameMasterOutput`** holds narrative fields, **`choices`**, **`suspicion`**, optional **`new_location_id`**, inventory deltas, NPC relationship deltas, **`events`**, etc. (`backend/models/game_types.py`).
- **`apply_game_master`** applies movement, inventory, NPC bonds, flags, memory log, **`last_narrative`**, and **`suspicion`** on **`GameState`** (`state_apply.py`).
- **`process_action`** returns **`ActionResponse`** including **`trace`** — a dict with **`turn`**, **`llm`**, and dumped **`memory` / `world` / `npcs` / `rules`** for debugging or UI (e.g. fate readout).

### Step 7 — How the UI updates

File: `frontend/src/store/gameStore.ts` → **`sendAction`** success handler:

- Saves **`state`** from the response (authoritative **`GameState`**).
- Builds **`beat`** from `situation`, `event`, `prompt`; sets **`tension`** client-side from **`events`** (joins strings) — the backend **NarrativeBeat** model only has three fields; **tension** is a **frontend presentation** layer.
- Updates **`choices`**, **`turn`**, **`suspicion`**, **`chronicle`**, **`beatEpoch`** (triggers typing animation reset), **`lastFeedback`** via **`extractFeedback(trace)`** (`utils/parseTrace.ts`).
- Sets **`loading: false`**.

React components subscribed with **`useGameStore`** re-render: **`StoryPanel`**, **`ChoicePanel`**, **`HUDPanel`**, **`GameTopBar`**, **`TurnOutcomeCard`**, etc.

---

## 3. Backend breakdown

### Folder: `backend/agents/`

| File | Purpose |
|------|---------|
| **`pipeline.py`** | Defines the five Agno agents (`_memory_agent`, `_world_agent`, `_npc_agent`, `_rule_agent`, `_gm_agent`) and **`run_pipeline`**. Chooses LLM vs fallback. |
| **`factory.py`** | **`build_chat_model`**, **`make_agent`**, **`run_structured`** — wires models and parses structured outputs. |
| **`fallback.py`** | Deterministic substitutes for every agent plus **`finalize_gm_output`** for post-processing LLM Game Master output. |

There is **no** separate `backend/llm/` folder. LLM configuration is in **`factory.py`** + **`config.py`**.

### Folder: `backend/models/`

| File | Purpose |
|------|---------|
| **`game_types.py`** | Pydantic models: **`GameState`**, **`Player`**, **`WorldState`**, **`NPC`**, **`Location`**, agent output models (**`MemoryAgentOutput`**, …, **`GameMasterOutput`**), API types like **`ActionResponse`**. |
| **`database.py`** | SQLAlchemy **`GameSessionRow`** (stores **`state_json`**), **`ActionLogRow`** (logs actions + narrative + **`trace_json`**), **`get_engine`**, **`session_scope`**. |

### Folder: `backend/routes/`

| File | Purpose |
|------|---------|
| **`game.py`** | **`POST /start-game`**, **`POST /action`**, **`GET /state`** — thin layer: validates bodies, calls **`game_service`**, maps to response models. |

### Folder: `backend/services/`

| File | Purpose |
|------|---------|
| **`game_service.py`** | **`create_session`**, **`process_action`**, **`load_state`**, **`save_state`** — orchestrates DB, Redis, pipeline, **`apply_game_master`**. |
| **`state_apply.py`** | **`apply_game_master`** — merges **`GameMasterOutput`** into **`GameState`**. |
| **`world_gen.py`** | **`create_initial_game`** — procedural locations/NPCs for a new session. |
| **`narrative_utils.py`** | **`intro_beat_and_choices`**, **`join_beat`** — opening narrative and first choices. |
| **`redis_cache.py`** | Optional Redis get/set for session snapshots. |

### `backend/config.py`

- Loads **`.env`** via **pydantic-settings**: database URL, CORS, OpenAI/Ollama keys and models, **`use_fallback_agents`**, Redis URL.

### `backend/main.py`

1. Creates the **FastAPI `app`**.
2. On startup, calls **`get_engine()`** so SQLite tables exist.
3. Adds **CORS** middleware from settings.
4. **`include_router`** from **`routes/game.py`**.
5. Exposes **`GET /health`**.

---

## 4. Agent logic (detailed)

Inputs are grounded in **`prompt_base`** = user action + **`GameState`** JSON (see `pipeline.py`). Outputs are the Pydantic classes in **`game_types.py`**.

### MemoryAgent

- **Input:** `prompt_base`.
- **Processing (LLM):** Instructions ask for durable memory from state + action.
- **Output:** **`MemoryAgentOutput`**: salient memories, inventory summary, relationship notes, story progression note.
- **Role:** Gives later agents (especially Game Master) a **compressed story context**.

### WorldAgent

- **Input:** `prompt_base` + Memory JSON.
- **Processing:** Grounds scene in **current location**, time, threats; lists **`present_npc_ids`**.
- **Output:** **`WorldAgentOutput`**.
- **Role:** **Environmental and spatial** truth for the beat.

### NPCAgent

- **Input:** `prompt_base` + Memory + World JSON.
- **Processing:** Reactions and dialogue for NPCs at the scene; disposition deltas.
- **Output:** **`NPCAgentOutput`** (list of **`NPCReaction`**).
- **Role:** **Social / voice** layer.

### RuleEngineAgent

- **Input:** `prompt_base` + World + NPC JSON.
- **Processing:** Classifies action, assigns **success_probability**, **roll_outcome**, mechanical consequences.
- **Output:** **`RuleEngineOutput`**.
- **Role:** **Game logic / odds** — feeds tension and GM constraints.

### GameMasterAgent

- **Input:** Full **`gm_prompt`** including all prior agent JSON + valid moves.
- **Processing:** Composes **situation**, **event**, **prompt**, **choices**, **suspicion**, optional **state deltas**.
- **Output:** **`GameMasterOutput`**.
- **Role:** **Final author** of the beat and suggested player options. **`finalize_gm_output`** ensures sane **choices** count and **suspicion** when using an LLM.

---

## 5. Frontend breakdown

### Entry

- **`frontend/src/main.tsx`** mounts **`App`**.
- **`frontend/src/App.tsx`** renders **`GamePage`**.

### Pages

- **`frontend/src/pages/GamePage.tsx`** — Landing (name + start) vs in-game **layout**: **`GameTopBar`**, three columns **`StoryPanel`**, center column (**`TurnOutcomeCard`**, **`ChoicePanel`**, **`CustomActionField`**), **`HUDPanel`**.

### Major components (what they render)

| Component | Role |
|-----------|------|
| **`GameTopBar.tsx`** | Turn, time, weather, risk bar, Map toggle (highlights ways in HUD). |
| **`StoryPanel.tsx`** | Scene text via **`SequentialStoryBeat`** (situation → event → tension → prompt); **`ChronicleStrip`** (collapsible past beats). |
| **`SequentialStoryBeat.tsx`** | Staggered typing animation; **`HighlightedText`** for names/places. |
| **`ChoicePanel.tsx`** | Primary **choice cards**; loading overlay; **`deriveFallbackChoices`** if API returns few choices (`utils/fallbackChoices.ts`). |
| **`CustomActionField.tsx`** | Secondary free-text action → same **`sendAction`**. |
| **`HUDPanel.tsx`** | **`StatsBar`**, location blurb, **`WorldMapStrip`** (travel buttons), inventory, **`NPCList`**. |
| **`TurnOutcomeCard.tsx`** | Shows **`lastFeedback`** when **`trace.rules`** parses (`parseTrace.ts`). |
| **`NPCList.tsx`** | RPG-style NPC cards (avatar initials, mood, trust/suspicion meters). |

### State management

- **`frontend/src/store/gameStore.ts`** — **Zustand** store: session id, **`GameState`**, narrative **`beat`**, **`choices`**, turn, suspicion, chronicle, loading, **`beatEpoch`**, **`lastFeedback`**.

### How API responses are used

- **`start-game`**: stores **`session_id`**, **`state`**, builds **`beat`** (adds constant **`INTRO_TENSION`** for the fourth UI field — not from API), **`choices`**, **`turn`**, **`suspicion`**.
- **`action`**: replaces **`state`**, updates **`beat`** (tension from **`events`** joined), **`choices`**, **`turn`**, **`suspicion`**, appends **chronicle**, **`extractFeedback(trace)`**.

### Types

- **`frontend/src/types/game.ts`** — mirrors backend **`GameState`** and API response shapes; **`NarrativeBeat`** on the client includes **`tension`** for UI only.

---

## 6. State management

### What is “game state”?

**`GameState`** (`game_types.py`) is the **single source of truth** for:

- **`player`** — name, HP, gold, stats, inventory.
- **`world`** — all **`locations`**, **`current_location_id`**, time, weather, flags.
- **`npcs`** — dict of **`NPC`** records (position, traits, **relationship**, mood).
- **`memory_log`** — short summaries per turn.
- **`last_narrative`** — text snapshot.
- **`suspicion`** — 0–100 HUD pressure.

### Where it is stored

- **Server:** SQLite column **`game_sessions.state_json`** (JSON serialization of **`GameState`**). Optional **Redis** cache copy.
- **Client:** Zustand **`state`** field, refreshed from every **`/action`** and **`/start-game`** response.

### How it changes after each action

1. Pipeline produces **`GameMasterOutput`**.
2. **`apply_game_master`** applies movement, inventory, NPC deltas, flags, memory line, **`suspicion`**, **`last_narrative`**.
3. Updated **`GameState`** returned to frontend → **replaces** store **`state`**.

---

## 7. Game loop (mapped to code)

```
Narrative shown (StoryPanel reads store.beat + state)
        ↓
Player picks choice or types deed (ChoicePanel / CustomActionField)
        ↓
sendAction → POST /action (game_service.process_action)
        ↓
run_pipeline → GameMasterOutput + trace
        ↓
apply_game_master → new GameState persisted
        ↓
JSON response → store updates choices, beat, state, suspicion, lastFeedback
        ↓
UI re-renders → repeat
```

**Starting a game:** **`startGame`** → **`POST /start-game`** → **`create_session`** (`world_gen` + **`intro_beat_and_choices`**) → no pipeline until first **`/action`**.

---

## 8. Data flow diagram (text)

```
User click / submit
       → Zustand sendAction
       → HTTP POST /action
       → game_service.process_action
       → load_state (Redis / SQLite)
       → run_pipeline (agents or fallback)
       → GameMasterOutput
       → apply_game_master → GameState
       → save DB + Redis + ActionLogRow
       → JSON { state, situation, event, prompt, choices, suspicion, events, trace }
       → Zustand set(...)
       → React components re-render
```

---

## 9. Key concepts to learn (from this repo)

| Concept | Where you see it |
|---------|------------------|
| **HTTP API as game loop** | `routes/game.py` + `game_service.py` |
| **Structured LLM outputs** | `run_structured` + Pydantic schemas |
| **Agent pipeline** | `pipeline.py` — sequential specialization |
| **Fallback / testability** | `fallback.py` when `build_chat_model` is `None` |
| **Single merged state** | `GameState` + `apply_game_master` |
| **Frontend state mirror** | Zustand holding server **`GameState`** plus UI-only fields (**tension**, **`beatEpoch`**) |

---

## 10. How to read this codebase (guide)

1. **Start:** `README.md` + this file.
2. **HTTP surface:** `backend/routes/game.py` — see exact JSON contracts.
3. **One full action:** `game_service.process_action` → `pipeline.run_pipeline` → `state_apply.apply_game_master`.
4. **Agent shapes:** `backend/models/game_types.py` — read **`GameMasterOutput`** and agent output classes.
5. **No LLM path:** `backend/agents/fallback.py` — understand deterministic behavior.
6. **Frontend path:** `gameStore.ts` → `GamePage.tsx` → `ChoicePanel.tsx` + `StoryPanel.tsx`.

To **trace execution**, set a breakpoint or log in **`process_action`** and **`run_pipeline`**, then follow **`sendAction`** on the client.

---

## 11. Improvements (optional observations)

**Done well**

- Clear split: **routes → services → agents → models**.
- **Structured outputs** keep agents interoperable.
- **Fallback** allows running without paid APIs.
- Frontend **choice-first** UX matches the backend **`choices`** array.

**Possible improvements** (not implemented here; ideas only)

- Automated tests for **`apply_game_master`** and **`run_pipeline`** with fixture **`GameState`**.
- OpenAPI client generation for TypeScript types instead of hand-written **`types/game.ts`**.
- Websockets or SSE if long-running generation becomes slow (currently synchronous HTTP).

---

*This document reflects the repository layout and files as analyzed for this guide. If you rename modules, update this file to match.*
