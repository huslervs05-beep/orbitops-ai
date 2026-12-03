import os
import json
import time
import logging
from typing import Type, TypeVar, Optional
from pydantic import BaseModel

logger = logging.getLogger("orbitops.ai")

T = TypeVar("T", bound=BaseModel)

FALLBACK_NOTICE = (
    "Demo fallback mode active (GEMINI_API_KEY not configured or unavailable). "
    "Output is generated deterministically from your actual records, not live Gemini AI."
)


def is_gemini_configured() -> bool:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    return bool(key and not key.startswith("your-") and key != "replace-me")


def get_gemini_model() -> str:
    return os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"


def call_gemini_structured(
    prompt: str,
    schema_model: Type[T],
    system_instruction: str,
    retries: int = 2,
) -> Optional[T]:
    """Call Gemini API using structured JSON output. Returns None if key missing or all retries fail."""
    if not is_gemini_configured():
        return None

    try:
        from google import genai
        from google.genai import types
    except ImportError:
        logger.warning("google-genai package not installed; falling back to demo mode.")
        return None

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = get_gemini_model()
    client = genai.Client(api_key=api_key)

    last_error = None
    for attempt in range(retries + 1):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=schema_model,
                    temperature=0.2,
                ),
            )
            raw_text = (response.text or "").strip()
            if not raw_text:
                raise ValueError("Empty Gemini response")
            data = json.loads(raw_text)
            return schema_model.model_validate(data)
        except Exception as exc:
            last_error = exc
            logger.warning(f"Gemini call attempt {attempt + 1} failed: {exc}")
            if attempt < retries:
                time.sleep(0.5 * (attempt + 1))

    logger.error(f"Gemini structured call exhausted retries: {last_error}")
    return None
