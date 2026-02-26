"""
Security utilities for AutoIntern.
Handles password hashing (bcrypt) and API key encryption (Fernet).
"""

from __future__ import annotations

import os
import base64
from typing import Optional

from passlib.context import CryptContext
from cryptography.fernet import Fernet

from config import ENCRYPTION_KEY

# ─────────────────────────────────────
# Password Hashing (bcrypt)
# ─────────────────────────────────────

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """
    Hash a plaintext password using bcrypt.

    Args:
        password: Plaintext password

    Returns:
        Hashed password string
    """
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a plaintext password against a hashed password.

    Args:
        plain_password: Plaintext password to check
        hashed_password: Previously hashed password

    Returns:
        True if password matches, False otherwise
    """
    try:
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


# ─────────────────────────────────────
# API Key Encryption (Fernet)
# ─────────────────────────────────────

def _get_fernet() -> Fernet:
    """
    Get Fernet encryption instance.
    Uses ENCRYPTION_KEY from config, or generates one for development.
    """
    key = ENCRYPTION_KEY

    if not key:
        # Development fallback — generate from a stable source
        # In production, ENCRYPTION_KEY MUST be set in .env
        key = base64.urlsafe_b64encode(b"autointern-dev-key-replace-me!!" + b"\x00")[:44]
        if isinstance(key, bytes):
            key = key.decode("utf-8")

    # Ensure key is valid Fernet key (must be 32 url-safe base64-encoded bytes)
    try:
        if isinstance(key, str):
            key = key.encode("utf-8")
        return Fernet(key)
    except Exception:
        # Generate a proper key as fallback
        proper_key = Fernet.generate_key()
        print("[Security] WARNING: ENCRYPTION_KEY invalid. Using generated key.")
        print("[Security] Set a proper ENCRYPTION_KEY in .env for production!")
        return Fernet(proper_key)


def encrypt_api_key(plaintext_key: str) -> str:
    """
    Encrypt an API key for storage in database.

    Args:
        plaintext_key: The raw API key to encrypt

    Returns:
        Encrypted key as string (safe to store in DB)
    """
    if not plaintext_key:
        return ""

    f = _get_fernet()
    encrypted = f.encrypt(plaintext_key.encode("utf-8"))
    return encrypted.decode("utf-8")


def decrypt_api_key(encrypted_key: str) -> str:
    """
    Decrypt an API key retrieved from database.

    Args:
        encrypted_key: The encrypted API key from DB

    Returns:
        Decrypted plaintext API key
    """
    if not encrypted_key:
        return ""

    try:
        f = _get_fernet()
        decrypted = f.decrypt(encrypted_key.encode("utf-8"))
        return decrypted.decode("utf-8")
    except Exception as e:
        print("[Security] Failed to decrypt API key: {}".format(str(e)))
        return ""


def generate_encryption_key() -> str:
    """
    Generate a new Fernet encryption key.
    Use this to create ENCRYPTION_KEY for .env.

    Returns:
        Base64-encoded encryption key string
    """
    key = Fernet.generate_key()
    return key.decode("utf-8")
