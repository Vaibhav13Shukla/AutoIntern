"""
AutoIntern Production Configuration
Loads environment variables, sets up paths, database URL, and security settings.
All modules import from here.
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from dotenv import load_dotenv
from cryptography.fernet import Fernet

# Load .env from project root
PROJECT_ROOT = Path(__file__).parent.parent
load_dotenv(PROJECT_ROOT / ".env")

# ─────────────────────────────────────
# API Keys (server defaults — used if user has no BYOK)
# ─────────────────────────────────────
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY", "")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")

# ─────────────────────────────────────
# LLM Settings
# ─────────────────────────────────────
LLM_MODEL = os.getenv("LLM_MODEL", "groq/llama-3.1-8b-instant")
LLM_BACKUP_MODEL = os.getenv("LLM_BACKUP_MODEL", "gemini/gemini-2.0-flash")
LLM_MAX_TOKENS = 4000
LLM_TEMPERATURE = 0.3
LLM_MAX_RETRIES = 3

# ─────────────────────────────────────
# Database
# ─────────────────────────────────────
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://aravind@localhost:5432/autointern"
)
# Railway uses DATABASE_URL with postgres:// prefix, SQLAlchemy needs postgresql://
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# ─────────────────────────────────────
# Authentication / Security
# ─────────────────────────────────────
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", secrets.token_hex(32))
JWT_ALGORITHM = "HS256"
JWT_ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
JWT_REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("JWT_REFRESH_TOKEN_EXPIRE_DAYS", "30"))

# Encryption key for storing user API keys at rest (must be valid Fernet key)
_raw_encryption_key = os.getenv("ENCRYPTION_KEY", "")
if _raw_encryption_key:
    ENCRYPTION_KEY = _raw_encryption_key
else:
    # Auto-generate a valid Fernet key for development
    ENCRYPTION_KEY = Fernet.generate_key().decode()
    _ENCRYPTION_KEY_GENERATED = True

# ─────────────────────────────────────
# Paths
# ─────────────────────────────────────
WORKSPACE_DIR = PROJECT_ROOT / os.getenv("WORKSPACE_DIR", "workspace")

# Ensure workspace directories exist
WORKSPACE_SUBDIRS = [
    WORKSPACE_DIR,
    WORKSPACE_DIR / "tailored_resumes",
    WORKSPACE_DIR / "cover_letters",
    WORKSPACE_DIR / "interview_prep",
    WORKSPACE_DIR / "tracker",
]

for _d in WORKSPACE_SUBDIRS:
    _d.mkdir(parents=True, exist_ok=True)

# ─────────────────────────────────────
# Production Settings
# ─────────────────────────────────────
ENV = os.getenv("ENV", "development")
DEBUG = os.getenv("DEBUG", "true").lower() == "true"
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")

# Rate limiting
RATE_LIMIT_PER_MINUTE = int(os.getenv("RATE_LIMIT_PER_MINUTE", "30"))

# ─────────────────────────────────────
# Validation
# ─────────────────────────────────────

def validate_config():
    """Check that required config values are set. Returns True if no errors."""
    errors = []  # type: list[str]
    warnings = []  # type: list[str]

    # Database is required
    if not DATABASE_URL:
        errors.append("DATABASE_URL is not set")
    else:
        db_display = DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else "configured"
        print("[Config] Database: {}".format(db_display))

    # At least one LLM key should exist (server default)
    if not GEMINI_API_KEY and not GROQ_API_KEY and not OPENROUTER_API_KEY:
        warnings.append("No default LLM API keys set. Users must provide their own (BYOK).")
    else:
        if GROQ_API_KEY:
            print("[Config] Default LLM: Groq ({})".format(LLM_MODEL))
        if GEMINI_API_KEY:
            print("[Config] Backup LLM: Gemini ({})".format(LLM_BACKUP_MODEL))
        if OPENROUTER_API_KEY:
            print("[Config] OpenRouter: available")

    if not TAVILY_API_KEY:
        warnings.append("TAVILY_API_KEY not set. Search features will require user key.")

    # Encryption key warning
    if getattr(__import__(__name__), "_ENCRYPTION_KEY_GENERATED", False):
        warnings.append("ENCRYPTION_KEY not set. Using auto-generated key. Set this in .env for production!")

    if ENV == "production" and "JWT_SECRET_KEY" not in os.environ:
        errors.append("JWT_SECRET_KEY must be set explicitly in production!")

    # Print results
    if errors:
        print("=" * 50)
        print("CONFIGURATION ERRORS:")
        for e in errors:
            print("  ERROR: {}".format(e))
        print("=" * 50)

    if warnings:
        for w in warnings:
            print("  WARNING: {}".format(w))

    print("[Config] Environment: {}".format(ENV))
    print("[Config] Workspace: {}".format(WORKSPACE_DIR))

    if not errors:
        print("[Config] Configuration OK")

    return len(errors) == 0
