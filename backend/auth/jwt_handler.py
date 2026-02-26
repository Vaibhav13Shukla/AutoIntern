"""
JWT token creation and verification for AutoIntern.
Handles access tokens and refresh tokens.
"""

from __future__ import annotations

import datetime
from typing import Optional, Dict, Union

from jose import jwt, JWTError

from config import (
    JWT_SECRET_KEY,
    JWT_ALGORITHM,
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES,
    JWT_REFRESH_TOKEN_EXPIRE_DAYS,
)


def create_access_token(user_id: str, email: str) -> str:
    """
    Create a JWT access token.

    Args:
        user_id: User's UUID
        email: User's email

    Returns:
        Encoded JWT token string
    """
    now = datetime.datetime.utcnow()
    expire = now + datetime.timedelta(minutes=JWT_ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "iat": now,
        "exp": expire,
    }

    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token


def create_refresh_token(user_id: str, email: str) -> str:
    """
    Create a JWT refresh token (longer lived).

    Args:
        user_id: User's UUID
        email: User's email

    Returns:
        Encoded JWT refresh token string
    """
    now = datetime.datetime.utcnow()
    expire = now + datetime.timedelta(days=JWT_REFRESH_TOKEN_EXPIRE_DAYS)

    payload = {
        "sub": user_id,
        "email": email,
        "type": "refresh",
        "iat": now,
        "exp": expire,
    }

    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token


def verify_token(token: str) -> Optional[Dict]:
    """
    Verify and decode a JWT token.

    Args:
        token: The JWT token string to verify

    Returns:
        Decoded payload dict if valid, None if invalid or expired
    """
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])

        user_id = payload.get("sub")
        email = payload.get("email")
        token_type = payload.get("type", "access")

        if not user_id or not email:
            print("[JWT] Token missing required fields")
            return None

        return {
            "user_id": user_id,
            "email": email,
            "type": token_type,
        }

    except JWTError as e:
        print("[JWT] Token verification failed: {}".format(str(e)))
        return None
    except Exception as e:
        print("[JWT] Unexpected error: {}".format(str(e)))
        return None


def verify_access_token(token: str) -> Optional[Dict]:
    """
    Verify an access token specifically.
    Rejects refresh tokens.

    Args:
        token: The JWT token string

    Returns:
        Decoded payload if valid access token, None otherwise
    """
    payload = verify_token(token)
    if payload is None:
        return None

    if payload.get("type") != "access":
        print("[JWT] Expected access token, got: {}".format(payload.get("type")))
        return None

    return payload


def verify_refresh_token(token: str) -> Optional[Dict]:
    """
    Verify a refresh token specifically.
    Rejects access tokens.

    Args:
        token: The JWT token string

    Returns:
        Decoded payload if valid refresh token, None otherwise
    """
    payload = verify_token(token)
    if payload is None:
        return None

    if payload.get("type") != "refresh":
        print("[JWT] Expected refresh token, got: {}".format(payload.get("type")))
        return None

    return payload
