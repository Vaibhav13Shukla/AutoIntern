"""
Centralized LLM Gateway for AutoIntern.
Every LLM call in the system goes through this module.
Never call litellm directly from engines.

Features:
- Automatic Groq -> Gemini fallback
- Rate limit aware with delays between calls
- JSON parsing with safety
- Retry with exponential backoff
- Guaranteed return (never crashes)
"""

from __future__ import annotations

import time
from typing import Union, Optional
from litellm import completion
from config import (
    GEMINI_API_KEY,
    GROQ_API_KEY,
    LLM_MODEL,
    LLM_BACKUP_MODEL,
    LLM_MAX_TOKENS,
    LLM_TEMPERATURE,
    LLM_MAX_RETRIES,
)
from utils.sanitize import safe_parse_json, clean_markdown_output


# Rate limiting: track last call time
_last_call_time = 0.0
_MIN_DELAY_BETWEEN_CALLS = 4.0  # seconds between calls to respect free tier


def _rate_limit_delay():
    """Wait if needed to respect rate limits on free tier."""
    global _last_call_time
    now = time.time()
    elapsed = now - _last_call_time
    if elapsed < _MIN_DELAY_BETWEEN_CALLS:
        wait = _MIN_DELAY_BETWEEN_CALLS - elapsed
        print("[LLM] Rate limit delay: {:.1f}s...".format(wait))
        time.sleep(wait)
    _last_call_time = time.time()


def call_llm(
    prompt,
    system_prompt="",
    expect_json=False,
    max_retries=None,
    temperature=None,
    max_tokens=None,
):
    """
    Single gateway for ALL LLM calls in AutoIntern.

    Args:
        prompt: The user prompt to send
        system_prompt: Optional system prompt for context
        expect_json: If True, parse response as JSON with safety
        max_retries: Override default retry count
        temperature: Override default temperature
        max_tokens: Override default max tokens

    Returns:
        str if expect_json is False
        dict if expect_json is True (guaranteed dict, never None)
    """
    if max_retries is None:
        max_retries = LLM_MAX_RETRIES
    if temperature is None:
        temperature = LLM_TEMPERATURE
    if max_tokens is None:
        max_tokens = LLM_MAX_TOKENS

    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": prompt})

    models_to_try = _get_available_models()

    for model in models_to_try:
        result = _try_model(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            max_retries=max_retries,
            expect_json=expect_json,
        )
        if result is not None:
            return result

    print("[LLM] WARNING: All models failed. Returning fallback.")
    if expect_json:
        return {"error": "All LLM calls failed", "raw_text": "", "parse_failed": True}
    return "[Error: LLM service unavailable. Please try again.]"


def _get_available_models():
    """Return list of models to try based on available API keys."""
    models = []
    if GROQ_API_KEY:
        models.append(LLM_MODEL)
    if GEMINI_API_KEY:
        models.append(LLM_BACKUP_MODEL)
    if not models:
        print("[LLM] ERROR: No API keys configured!")
        models.append(LLM_MODEL)
    return models


def _try_model(
    model,
    messages,
    temperature,
    max_tokens,
    max_retries,
    expect_json,
):
    """
    Try calling a specific model with retries.
    Returns None if all retries exhausted (so caller can try next model).
    """
    for attempt in range(max_retries):
        try:
            # Apply rate limiting delay
            _rate_limit_delay()

            print("[LLM] Calling {} (attempt {}/{})...".format(model, attempt + 1, max_retries))

            response = completion(
                model=model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
            )

            content = response.choices[0].message.content

            if content is None or content.strip() == "":
                print("[LLM] Empty response from {}, retrying...".format(model))
                continue

            content = content.strip()
            print("[LLM] Got response from {} ({} chars)".format(model, len(content)))

            if expect_json:
                return safe_parse_json(content)
            return clean_markdown_output(content)

        except Exception as e:
            error_msg = str(e)
            print("[LLM] Attempt {} failed on {}: {}".format(
                attempt + 1, model, error_msg[:150]
            ))

            if "rate" in error_msg.lower() or "429" in error_msg:
                wait_time = max(10, 2 ** (attempt + 2))
                print("[LLM] Rate limited. Waiting {}s...".format(wait_time))
                time.sleep(wait_time)
            elif "quota" in error_msg.lower() or "exhausted" in error_msg.lower():
                print("[LLM] Quota exceeded on {}. Switching to next model...".format(model))
                return None
            elif attempt < max_retries - 1:
                wait_time = 2 ** (attempt + 1)
                print("[LLM] Waiting {}s before retry...".format(wait_time))
                time.sleep(wait_time)

    print("[LLM] All {} attempts failed on {}".format(max_retries, model))
    return None


def call_llm_json(prompt, system_prompt=""):
    """Convenience wrapper: always returns a dict."""
    return call_llm(prompt, system_prompt=system_prompt, expect_json=True)


def call_llm_text(prompt, system_prompt=""):
    """Convenience wrapper: always returns a string."""
    result = call_llm(prompt, system_prompt=system_prompt, expect_json=False)
    if isinstance(result, dict):
        return result.get("raw_text", str(result))
    return str(result)


def test_llm_connection():
    """
    Test that LLM is working. Call this at startup.
    Returns dict with status and model info.
    """
    print("[LLM] Testing connection...")

    result = call_llm(
        prompt='Respond with exactly this JSON: {"status": "ok", "message": "AutoIntern LLM ready"}',
        system_prompt="You are a test bot. Return only the JSON requested. No other text.",
        expect_json=True,
        max_retries=2,
        temperature=0.0,
    )

    if isinstance(result, dict) and result.get("status") == "ok":
        print("[LLM] Connection test PASSED")
        return {"connected": True, "model": LLM_MODEL, "result": result}
    elif isinstance(result, dict) and result.get("parse_failed"):
        print("[LLM] Connection test FAILED - could not get valid response")
        return {"connected": False, "model": LLM_MODEL, "error": result}
    else:
        print("[LLM] Connection test PARTIAL - got response but unexpected format")
        return {"connected": True, "model": LLM_MODEL, "result": result}
