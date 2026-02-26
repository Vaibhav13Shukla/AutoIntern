"""
Database connection and session management for AutoIntern.
Uses SQLAlchemy with PostgreSQL.
"""

from __future__ import annotations

from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base, Session

from config import DATABASE_URL

# Create SQLAlchemy engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
    echo=False,
)

# Session factory
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

# Base class for all models
Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a database session.
    Automatically closes session after request completes.

    Usage in endpoints:
        @app.get("/example")
        def example(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Create all database tables.
    Call this once at startup.
    """
    import models  # noqa: F401 — import so Base knows about all models
    Base.metadata.create_all(bind=engine)
    print("[Database] All tables created successfully")


def check_db_connection() -> bool:
    """
    Test database connectivity.
    Returns True if connection works, False otherwise.
    """
    try:
        db = SessionLocal()
        db.execute("SELECT 1")
        db.close()
        print("[Database] Connection test PASSED")
        return True
    except Exception as e:
        print("[Database] Connection test FAILED: {}".format(str(e)))
        return False
