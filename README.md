# AI Dungeon Master — Multi-Agent Story Engine

Interactive dark-fantasy storytelling powered by **FastAPI**, **SQLite**, optional **Redis**, and the **Agno** agent framework. Specialist agents (memory, world, NPCs, rules, game master) exchange **structured Pydantic payloads**, then the Game Master composes the final prose.

## About the game

**AI Dungeon Master** is a small, single-player **choice-driven RPG** that feels closer to a digital gamebook than a chat window. You play a wanderer near a rain-slick castle; the world, people, and outcomes are **generated each session** (procedural locations and NPCs), not a single fixed script.

Behind the scenes, several **Agno agents** collaborate: one tracks **memory** and story pressure, one grounds **place and time**, one voices **NPCs**, one runs a **rule engine** (risk, odds, consequences), and a **Game Master** turns that into the next **beat** of the story. The API returns **structured text** (situation, event, optional tension from events, prompt) and **3–5 suggested actions** so the UI can present **clear choices** instead of free-form chat.

You can run with a real LLM (**OpenAI** or local **Ollama**) for rich prose, or with **no API key** at all: the server falls back to **deterministic** agent logic so the game loop still works for development and demos.

## How to play

1. **Start the stack** (API on port 8000, UI on 5173) as in [Setup](#setup) below.
2. Open the web UI, **enter a hero name**, and click **Enter the tale** to call `POST /start-game` and open a new session.
3. **Read the left “Scene” panel.** The story is split into **Situation**, **Event**, **Tension** (often driven by the last beat’s game events), and **Prompt**, with a short typing-style reveal. Older beats live in a **collapsible chronicle** so the focus stays on the **current** moment.
4. **Act with the large choice cards** in the center. Each card sends your chosen line to `POST /action` as the `action` string. That is the **main** way to play.
5. **Optional:** expand **Custom deed** to type your own action in free text; it uses the same endpoint.
6. Use the **top bar** for **turn**, **time of day**, **weather**, overall **risk**, and the **Map** control (highlights **ways** to neighboring locations on the right).
7. Watch the **HUD** on the right for **vitals**, **current location**, **quick travel** to connected places, **inventory**, and **NPCs** at your location (disposition and traits). After some turns, a **Fate** line may appear when the backend trace includes rule-engine results (outcome and approximate probability).

There is no separate win screen: the loop is **read → choose (or type) → see the next beat** until you stop or restart.

## Architecture

- **Backend** (`backend/`): FastAPI routes (`POST /start-game`, `POST /action`, `GET /state`), SQLAlchemy persistence, Redis-backed optional cache.
- **Agents** (`backend/agents/`): Agno `Agent` instances with `output_schema` for JSON-first collaboration; automatic **fallback heuristics** when no LLM is configured.
- **Frontend** (`frontend/`): React + Vite + Tailwind CSS v4 + Zustand — choice-based **Scene** panel, **HUD** (map strip, inventory, NPCs), fate/readouts when trace data exists, typing-style beats, keyword highlighting.

## Agents and tooling

### Agents

Each player action runs the pipeline in `backend/agents/pipeline.py` (**Memory → World → NPC → Rules → Game Master**). With an LLM configured, five Agno `Agent` instances run in that order; each returns a **Pydantic** model (structured JSON via `output_schema`).

| Agent | Role | Output model (`backend/models/game_types.py`) |
|--------|------|-----------------------------------------------|
| **MemoryAgent** | Pulls salient memories, inventory summary, relationship notes, story hint | `MemoryAgentOutput` |
| **WorldAgent** | Grounds place and time; location description, threats, present NPC ids | `WorldAgentOutput` |
| **NPCAgent** | Per-NPC reaction, dialogue, disposition change | `NPCAgentOutput` |
| **RuleEngineAgent** | Action type, success probability, roll outcome, mechanical consequences, flags | `RuleEngineOutput` |
| **GameMasterAgent** | Composes the beat: situation / event / prompt text, **choices**, **suspicion**, inventory/move/bond updates | `GameMasterOutput` |

The Game Master step is followed by **`finalize_gm_output`** in `backend/agents/fallback.py`, which normalizes choice count (3–5) and blends suspicion when using an LLM.

If no model is available (or `USE_FALLBACK_AGENTS=true`), the same roles are handled by **deterministic Python** in `backend/agents/fallback.py` instead of remote agents.

### Tools

The codebase does **not** register Agno **Tools** (external function-calling toolkits on agents). Agents only use **structured outputs**: `run_structured()` in `backend/agents/factory.py` calls `Agent.run(prompt, output_schema=<schema>)` and validates the result.

**Supporting pieces** (integration and plumbing, not in-agent tools):

| Piece | Location / role |
|--------|-------------------|
| **`build_chat_model`** | `backend/agents/factory.py` — picks **OpenAI** (`OpenAIChat`) or **Ollama** (`Ollama`) from env/settings |
| **`run_structured`** | Runs one agent and parses content into the given Pydantic schema |
| **`finalize_gm_output`** | Post-processes Game Master output for choices and suspicion |
| **FastAPI** | `backend/main.py`, `backend/routes/game.py` — HTTP API for the session loop |
| **SQLite + SQLAlchemy** | `backend/models/database.py` — sessions and action logs |
| **Redis (optional)** | `backend/services/redis_cache.py` — optional session cache |
| **Game services** | `backend/services/game_service.py`, `state_apply.py`, `world_gen.py`, `narrative_utils.py` — sessions, state merge, procedural world |

## Prerequisites

- Python 3.11+
- Node 20+ (for the UI)
- (Optional) OpenAI API key **or** [Ollama](https://ollama.com/) for local models
- (Optional) Redis for session caching

## Setup

### 1. Python environment

```bash
cd /path/to/agno-game
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
```

For Ollama support (local LLM), also install:

```bash
pip install ollama
```

### 2. Configuration

```bash
cp .env.example .env
# Set OPENAI_API_KEY and/or OLLAMA_HOST, or rely on built-in fallback (no key).
```

If **no** API key and **no** Ollama host are set, the server uses **deterministic fallback** agents so you can run and test the full stack offline.

### 3. Run the API

From the **repository root** (so `PYTHONPATH` includes the `backend` package):

```bash
export PYTHONPATH=.
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

Health check: `GET http://127.0.0.1:8000/health`

### 4. Run the UI

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. The Vite dev server proxies `/start-game`, `/action`, `/state`, and `/health` to port 8000.

### 5. Production build (frontend)

```bash
cd frontend
npm run build
npm run preview   # or serve dist/ with any static host
```

Set `VITE_API_BASE` to your API origin if the UI is not proxied (e.g. `VITE_API_BASE=https://api.example.com`).

## API summary

| Method | Path | Description |
|--------|------|-------------|
| POST | `/start-game` | Body: `{ "player_name": "..." }` — returns `session_id`, `state`, `turn`, `narrative`, `situation`, `event`, `prompt`, `choices[]`, `suspicion` |
| POST | `/action` | Body: `{ "session_id", "action" }` — same narrative fields + `choices[]` for the next beat |
| GET | `/state?session_id=...` | Current snapshot |

## Example prompts to try

1. **Approach** — “I walk along the track toward the castle gates, hood drawn low.”
2. **Stealth** — “I sneak toward the gate, sticking to the tree line and watching the torches.”
3. **Social** — “I greet the gate captain politely and ask for news from the road.”
4. **Investigation** — “I examine the ground near the gate for fresh tracks or wax seals.”
5. **Movement** — “I enter the courtyard and look for someone who looks official.”
6. **Risk** — “I try to slip past the guards during a wagon delivery.”
7. **Exploration** — “I descend toward the vault under the keep, ears open.”

## Project layout

```
agno-game/
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── agents/          # Agno agents + pipeline + fallback
│   ├── models/          # Pydantic game types + SQLAlchemy
│   ├── routes/          # FastAPI routers
│   ├── services/        # Game lifecycle, Redis, state merge
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── store/
│   │   └── types/
│   └── package.json
├── .env.example
└── README.md
```

## License

MIT — use freely for learning and prototyping.
