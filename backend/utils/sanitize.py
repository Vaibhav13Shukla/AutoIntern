"""
Sanitization utilities for cleaning LLM outputs.
Handles markdown fences, malformed JSON, and unexpected formats.
"""

import json
import re


def strip_markdown_fences(text: str) -> str:
    """Remove markdown code fences like ```json ... ``` from LLM output."""
    if not isinstance(text, str):
        return str(text)
    
    text = re.sub(r'^```(?:json|python|markdown|md|text)?\s*\n?', '', text, flags=re.MULTILINE)
    text = re.sub(r'\n?```\s*$', '', text, flags=re.MULTILINE)
    
    return text.strip()


def extract_json_from_text(text: str):
    """
    Try multiple strategies to extract valid JSON from LLM output.
    Returns parsed JSON or None if all strategies fail.
    """
    if not isinstance(text, str):
        return None
    
    cleaned = strip_markdown_fences(text).strip()
    
    try:
        return json.loads(cleaned)
    except (json.JSONDecodeError, ValueError):
        pass
    
    obj_match = re.search(r'\{[\s\S]*\}', cleaned)
    if obj_match:
        try:
            return json.loads(obj_match.group())
        except (json.JSONDecodeError, ValueError):
            pass
    
    arr_match = re.search(r'\[[\s\S]*\]', cleaned)
    if arr_match:
        try:
            return json.loads(arr_match.group())
        except (json.JSONDecodeError, ValueError):
            pass
    
    fixed = cleaned
    fixed = re.sub(r',\s*([}\]])', r'\1', fixed)
    fixed = fixed.replace("'", '"')
    
    try:
        return json.loads(fixed)
    except (json.JSONDecodeError, ValueError):
        pass
    
    return None


def safe_parse_json(text: str, fallback: dict = None) -> dict:
    """
    Parse JSON from LLM output with guaranteed dict return.
    Never raises. Never returns None.
    """
    result = extract_json_from_text(text)
    
    if result is not None:
        if isinstance(result, dict):
            return result
        if isinstance(result, list):
            return {"items": result}
    
    if fallback is not None:
        return fallback
    
    return {"raw_text": text, "parse_failed": True}


def clean_markdown_output(text: str) -> str:
    """Clean markdown output from LLM for file saving."""
    if not isinstance(text, str):
        return str(text)
    
    text = text.strip()
    
    if text.startswith('```') and text.endswith('```'):
        text = strip_markdown_fences(text)
    
    if not text.endswith('\n'):
        text += '\n'
    
    return text


def truncate_text(text: str, max_chars: int = 3000) -> str:
    """Safely truncate text to fit in LLM context windows."""
    if not isinstance(text, str):
        return str(text)[:max_chars]
    
    if len(text) <= max_chars:
        return text
    
    return text[:max_chars] + "\n\n[... truncated ...]"
