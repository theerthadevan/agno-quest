"""Application configuration."""

from functools import lru_cache
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./dungeon_master.db"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # LLM: set OPENAI_API_KEY for OpenAI, or use Ollama for local models
    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4o-mini"

    ollama_host: Optional[str] = None  # e.g. http://localhost:11434
    ollama_model: str = "llama3.1"

    # Force heuristic pipeline (no remote LLM calls) — env: USE_FALLBACK_AGENTS
    use_fallback_agents: bool = False

    redis_url: Optional[str] = None
    redis_ttl_seconds: int = 3600


@lru_cache
def get_settings() -> Settings:
    return Settings()
