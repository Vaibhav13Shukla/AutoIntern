"""
FastAPI authentication dependencies for AutoIntern.
Provides get_current_user middleware to protect endpoints.
"""

from __future__ import annotations

from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from database import get_db
from models import User, UserAPIKey
from auth.jwt_handler import verify_access_token
from auth.security import decrypt_api_key

# HTTP Bearer scheme — expects "Authorization: Bearer <token>" header
security_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency that extracts and validates the current user from JWT token.

    Usage:
        @app.get("/protected")
        def protected_endpoint(user: User = Depends(get_current_user)):
            ...

    Raises:
        HTTPException 401 if token is missing, invalid, or user not found
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    # Verify the JWT token
    payload = verify_access_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("user_id")

    # Look up user in database
    user = db.query(User).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    return user


def get_user_api_keys(user: User, db: Session) -> dict:
    """
    Get decrypted API keys for a user.
    Returns dict of provider -> plaintext key.

    Args:
        user: User object
        db: Database session

    Returns:
        Dict like {"openrouter": "sk-...", "tavily": "tvly-...", "gemini": "AIza..."}
    """
    keys = db.query(UserAPIKey).filter(
        UserAPIKey.user_id == user.id,
        UserAPIKey.is_active == True,
    ).all()

    decrypted_keys = {}
    for key_record in keys:
        decrypted = decrypt_api_key(key_record.encrypted_key)
        if decrypted:
            decrypted_keys[key_record.provider] = decrypted

    return decrypted_keys


def get_user_llm_key(user: User, db: Session) -> Optional[str]:
    """
    Get the user's LLM API key (checks openrouter, groq, gemini in order).

    Args:
        user: User object
        db: Database session

    Returns:
        API key string or None if no LLM key is set
    """
    keys = get_user_api_keys(user, db)

    # Check providers in priority order
    for provider in ["openrouter", "groq", "gemini"]:
        if provider in keys and keys[provider]:
            return keys[provider]

    return None


def get_user_tavily_key(user: User, db: Session) -> Optional[str]:
    """
    Get the user's Tavily API key.

    Args:
        user: User object
        db: Database session

    Returns:
        Tavily API key string or None
    """
    keys = get_user_api_keys(user, db)
    return keys.get("tavily")


def get_user_workspace_dir(user: User) -> str:
    """
    Get the workspace directory path for a specific user.
    Creates it if it doesn't exist.

    Args:
        user: User object

    Returns:
        Path string to user's workspace directory
    """
    import os
    from config import WORKSPACE_DIR

    user_workspace = os.path.join(str(WORKSPACE_DIR), "users", user.id)

    # Create subdirectories
    subdirs = [
        user_workspace,
        os.path.join(user_workspace, "tailored_resumes"),
        os.path.join(user_workspace, "cover_letters"),
        os.path.join(user_workspace, "interview_prep"),
        os.path.join(user_workspace, "tracker"),
    ]

    for d in subdirs:
        os.makedirs(d, exist_ok=True)

    return user_workspace
