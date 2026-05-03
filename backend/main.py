"""FastAPI entrypoint — AI Dungeon Master backend."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import get_settings
from backend.models.database import get_engine
from backend.routes.game import router as game_router

settings = get_settings()

app = FastAPI(
    title="AI Dungeon Master — Multi-Agent Story Engine",
    version="0.1.0",
    description="Agno-powered collaborative narrative engine with FastAPI + SQLite.",
)


@app.on_event("startup")
def startup():
    get_engine()


origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(game_router)


@app.get("/health")
def health():
    return {"status": "ok"}
