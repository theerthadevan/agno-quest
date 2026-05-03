"""Construct Agno chat models and agents."""

from __future__ import annotations

from typing import Optional, Type

from agno.agent import Agent
from pydantic import BaseModel

from backend.config import Settings


def build_chat_model(settings: Settings):
    if settings.use_fallback_agents:
        return None

    if settings.ollama_host:
        from agno.models.ollama import Ollama

        return Ollama(id=settings.ollama_model, host=settings.ollama_host)

    if settings.openai_api_key:
        from agno.models.openai import OpenAIChat

        return OpenAIChat(id=settings.openai_model, api_key=settings.openai_api_key)

    return None


def make_agent(
    *,
    name: str,
    instructions: list[str],
    model,
    structured_output: Optional[Type[BaseModel]] = None,
) -> Agent:
    kwargs = dict(
        name=name,
        model=model,
        instructions=instructions,
        markdown=False,
    )
    return Agent(**kwargs)


def run_structured(agent: Agent, prompt: str, schema: Type[BaseModel]) -> BaseModel:
    """Run agent with structured output; raises on failure."""
    result = agent.run(prompt, output_schema=schema)
    content = result.content
    if isinstance(content, schema):
        return content
    if isinstance(content, dict):
        return schema.model_validate(content)
    if isinstance(content, BaseModel):
        return schema.model_validate(content.model_dump())
    text = result.get_content_as_string() if hasattr(result, "get_content_as_string") else str(content)
    import json

    try:
        data = json.loads(text)
        return schema.model_validate(data)
    except Exception as exc:
        raise ValueError(f"Could not parse structured output: {text[:500]}") from exc
