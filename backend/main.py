"""
AutoIntern API — Production FastAPI Backend
Connects all three engines with authentication, BYOK key management, and per-user isolation.

Endpoints:
    PUBLIC:
        GET  /                        — API info
        GET  /health                  — Health check

    AUTH:
        POST /auth/register           — Create account
        POST /auth/login              — Login
        POST /auth/refresh            — Refresh token
        GET  /auth/me                 — Get profile
        DELETE /auth/me               — Delete account

    API KEYS (BYOK):
        POST /settings/api-keys       — Save API key
        GET  /settings/api-keys       — List saved keys
        DELETE /settings/api-keys/{provider} — Delete key

    ENGINES (protected):
        POST /upload-resume           — Upload resume PDF
        POST /engine/scout            — Engine 1: Find internships
        POST /engine/apply            — Engine 2: Tailor resume
        POST /engine/prepare          — Engine 3: Interview prep

    FILES (protected):
        GET  /workspace-tree          — List generated files
        GET  /workspace/{filepath}    — Read file content
        GET  /resume/parsed           — Get parsed resume data
"""

from __future__ import annotations

import os
import shutil
import sys
import re
from typing import Optional

from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from sqlalchemy.orm import Session
from pydantic import BaseModel

# Ensure backend modules are importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from config import WORKSPACE_DIR, ALLOWED_ORIGINS, ENV, validate_config
from database import get_db, Base, engine
from models import User, UserAPIKey, Resume, Application, ScoutSession, PrepSession, ApplicationTracker
from auth.router import router as auth_router
from auth.dependencies import (
    get_current_user,
    get_user_api_keys,
    get_user_llm_key,
    get_user_tavily_key,
    get_user_workspace_dir,
)
from auth.security import encrypt_api_key, decrypt_api_key
from auth.jwt_handler import verify_access_token
from engines.intelligence import run_intelligence_engine
from engines.application import run_application_engine
from engines.preparation import run_preparation_engine
from core.resume_parser import load_parsed_resume
from utils.file_io import list_workspace_files, read_markdown, read_json
from utils.pdf_export import markdown_to_pdf


# ─────────────────────────────────────
# Initialize App
# ─────────────────────────────────────

app = FastAPI(
    title="AutoIntern API",
    description="AI Career Autopilot — Internship Discovery, Resume Tailoring, Interview Prep",
    version="2.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate Limiting
from middleware.rate_limiter import RateLimiterMiddleware
app.add_middleware(RateLimiterMiddleware)

# Include auth router
app.include_router(auth_router)


# ─────────────────────────────────────
# Startup
# ─────────────────────────────────────

@app.on_event("startup")
async def startup_event():
    """Initialize database and validate config on startup."""
    print("\n" + "=" * 50)
    print("AutoIntern API v2.0.0 Starting...")
    print("=" * 50)
    validate_config()

    # Create all tables
    Base.metadata.create_all(bind=engine)
    print("[Startup] Database tables ready")
    print("=" * 50 + "\n")


# ─────────────────────────────────────
# Pydantic Schemas
# ─────────────────────────────────────

class APIKeyRequest(BaseModel):
    provider: str
    api_key: str

class ScoutRequest(BaseModel):
    target_role: str
    location: Optional[str] = ""

class ApplyRequest(BaseModel):
    job_description: str
    company: str
    role_title: str

class PrepareRequest(BaseModel):
    job_description: str
    company: str
    role_title: str
    days: Optional[int] = 5


# ─────────────────────────────────────
# PUBLIC ENDPOINTS
# ─────────────────────────────────────

@app.get("/")
def root():
    """API info and available endpoints."""
    return {
        "service": "AutoIntern API",
        "version": "2.0.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "version": "2.0.0",
        "environment": ENV,
    }


# ─────────────────────────────────────
# API KEY MANAGEMENT (BYOK)
# ─────────────────────────────────────

@app.post("/settings/api-keys")
def save_api_key(
    request: APIKeyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save or update an API key for a provider."""
    valid_providers = ["openrouter", "gemini", "groq", "tavily"]
    provider = request.provider.lower().strip()

    if provider not in valid_providers:
        raise HTTPException(
            status_code=400,
            detail="Invalid provider. Must be one of: {}".format(", ".join(valid_providers)),
        )

    if not request.api_key or len(request.api_key) < 10:
        raise HTTPException(
            status_code=400,
            detail="API key is too short or empty.",
        )

    # Encrypt the key
    encrypted = encrypt_api_key(request.api_key)

    # Check if key for this provider already exists
    existing = db.query(UserAPIKey).filter(
        UserAPIKey.user_id == user.id,
        UserAPIKey.provider == provider,
    ).first()

    if existing:
        existing.encrypted_key = encrypted
        existing.is_active = True
        print("[API Keys] Updated {} key for user {}".format(provider, user.id[:8]))
    else:
        new_key = UserAPIKey(
            user_id=user.id,
            provider=provider,
            encrypted_key=encrypted,
        )
        db.add(new_key)
        print("[API Keys] Saved new {} key for user {}".format(provider, user.id[:8]))

    db.commit()

    return {
        "message": "API key saved for {}".format(provider),
        "provider": provider,
    }


@app.get("/settings/api-keys")
def list_api_keys(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List saved API keys (provider names only, never actual keys)."""
    keys = db.query(UserAPIKey).filter(UserAPIKey.user_id == user.id).all()

    return {
        "keys": [
            {
                "provider": k.provider,
                "is_active": k.is_active,
                "created_at": k.created_at.isoformat() if k.created_at else "",
                "updated_at": k.updated_at.isoformat() if k.updated_at else "",
            }
            for k in keys
        ]
    }


@app.delete("/settings/api-keys/{provider}")
def delete_api_key(
    provider: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete an API key for a provider."""
    provider = provider.lower().strip()

    key = db.query(UserAPIKey).filter(
        UserAPIKey.user_id == user.id,
        UserAPIKey.provider == provider,
    ).first()

    if not key:
        raise HTTPException(status_code=404, detail="No API key found for {}".format(provider))

    db.delete(key)
    db.commit()

    return {"message": "API key for {} deleted".format(provider)}


# ─────────────────────────────────────
# RESUME UPLOAD
# ─────────────────────────────────────

@app.post("/upload-resume")
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a resume PDF file."""
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    # Get user workspace
    user_workspace = get_user_workspace_dir(user)
    resume_path = os.path.join(user_workspace, "my_resume.pdf")

    try:
        content = await file.read()

        # Check file size (max 5MB)
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File too large. Maximum 5MB.")

        with open(resume_path, "wb") as f:
            f.write(content)

        file_size = os.path.getsize(resume_path)

        # Save resume record in database
        existing_resume = db.query(Resume).filter(
            Resume.user_id == user.id,
            Resume.is_primary == True,
        ).first()

        if existing_resume:
            existing_resume.filename = file.filename
            existing_resume.file_path = resume_path
            existing_resume.parsed_data = None
            existing_resume.raw_text = None
            existing_resume.skills = None
        else:
            new_resume = Resume(
                user_id=user.id,
                filename=file.filename,
                file_path=resume_path,
                is_primary=True,
            )
            db.add(new_resume)

        db.commit()

        print("[API] Resume uploaded for user {}: {} ({} bytes)".format(
            user.id[:8], file.filename, file_size
        ))

        return {
            "message": "Resume uploaded successfully",
            "filename": file.filename,
            "size_bytes": file_size,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to save resume: {}".format(str(e)))


# ─────────────────────────────────────
# ENGINE 1 — SCOUT
# ─────────────────────────────────────

@app.post("/engine/scout")
async def engine_scout(
    request: ScoutRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Engine 1: Find and rank internships."""
    user_workspace = get_user_workspace_dir(user)
    resume_path = os.path.join(user_workspace, "my_resume.pdf")

    if not os.path.exists(resume_path):
        raise HTTPException(status_code=400, detail="Upload a resume first.")

    # Check user has required API keys
    user_keys = get_user_api_keys(user, db)
    llm_key = get_user_llm_key(user, db)
    tavily_key = get_user_tavily_key(user, db)

    if not llm_key and not tavily_key:
        raise HTTPException(
            status_code=400,
            detail="Please add at least one LLM API key and a Tavily key in Settings.",
        )

    try:
        result = run_intelligence_engine(
            resume_path=resume_path,
            target_role=request.target_role,
            location=request.location or "",
            output_dir=user_workspace,
        )

        # Save scout session to database
        session = ScoutSession(
            user_id=user.id,
            target_role=request.target_role,
            location=request.location or "",
            total_found=result.get("total_found", 0),
            results=result.get("listings", []),
            skill_gaps=result.get("skill_gaps", []),
        )
        db.add(session)
        db.commit()

        return {
            "status": "success",
            "engine": "intelligence",
            "total_found": result.get("total_found", 0),
            "skill_gaps": result.get("skill_gaps", []),
            "listings": result.get("listings", []),
        }

    except Exception as e:
        print("[API] Engine 1 error for user {}: {}".format(user.id[:8], str(e)))
        return JSONResponse(
            status_code=500,
            content={"status": "error", "engine": "intelligence", "detail": str(e)},
        )


# ─────────────────────────────────────
# ENGINE 2 — APPLY
# ─────────────────────────────────────

@app.post("/engine/apply")
async def engine_apply(
    request: ApplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Engine 2: Tailor resume and generate application package."""
    user_workspace = get_user_workspace_dir(user)
    resume_path = os.path.join(user_workspace, "my_resume.pdf")
    company = request.company
    role_title = request.role_title

    if not os.path.exists(resume_path):
        raise HTTPException(status_code=400, detail="Upload a resume first.")

    try:
        result = run_application_engine(
            resume_path=resume_path,
            job_description=request.job_description,
            company=company,
            role_title=role_title,
            output_dir=user_workspace,
        )

        # Save application record to database
        application = Application(
            user_id=user.id,
            company=company,
            role_title=role_title,
            job_description=request.job_description,
            ats_score_before=result.get("before_ats", {}).get("total_score", 0),
            ats_score_after=result.get("after_ats", {}).get("total_score", 0),
            ats_improvement=result.get("improvement", 0),
        )

        # Link to primary resume if exists
        primary_resume = db.query(Resume).filter(
            Resume.user_id == user.id,
            Resume.is_primary == True,
        ).first()
        if primary_resume:
            application.resume_id = primary_resume.id

        db.add(application)
        db.commit()

        response = {
            "status": "success",
            "engine": "application",
            "company": result.get("company", ""),
            "role": result.get("role", ""),
            "before_ats": result.get("before_ats", {}),
            "after_ats": result.get("after_ats", {}),
            "improvement": result.get("improvement", 0),
            "saved_files": result.get("saved_files", {}),
        }

        # Auto-track application
        try:
            from models import ApplicationTracker
            tracker_entry = ApplicationTracker(
                user_id=user.id,
                company=result.get("company", company),
                role=result.get("role", role_title),
                status="tailored",
                ats_before=result.get("before_ats", {}).get("total_score"),
                ats_after=result.get("after_ats", {}).get("total_score"),
                ats_improvement=result.get("improvement"),
            )
            db.add(tracker_entry)
            db.commit()
        except Exception as e:
            print("[Tracker] Auto-track failed: {}".format(str(e)))

        return response

    except Exception as e:
        print("[API] Engine 2 error for user {}: {}".format(user.id[:8], str(e)))
        return JSONResponse(
            status_code=500,
            content={"status": "error", "engine": "application", "detail": str(e)},
        )


# ─────────────────────────────────────
# ENGINE 3 — PREPARE
# ─────────────────────────────────────

@app.post("/engine/prepare")
async def engine_prepare(
    request: PrepareRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Engine 3: Generate interview preparation package."""
    user_workspace = get_user_workspace_dir(user)
    resume_path = os.path.join(user_workspace, "my_resume.pdf")

    if not os.path.exists(resume_path):
        raise HTTPException(status_code=400, detail="Upload a resume first.")

    # Load skill gaps if available
    skill_gaps = _load_skill_gaps(user_workspace)

    try:
        result = run_preparation_engine(
            resume_path=resume_path,
            job_description=request.job_description,
            company=request.company,
            role_title=request.role_title,
            days_until_interview=request.days or 5,
            skill_gaps=skill_gaps,
            output_dir=user_workspace,
        )

        # Save prep session to database
        prep = PrepSession(
            user_id=user.id,
            company=request.company,
            role_title=request.role_title,
            days_until_interview=request.days or 5,
            prep_dir=result.get("prep_dir", ""),
            files_generated=result.get("files_generated", []),
        )
        db.add(prep)
        db.commit()

        return {
            "status": "success",
            "engine": "preparation",
            "company": result.get("company", ""),
            "role": result.get("role", ""),
            "days": result.get("days", 5),
            "files_generated": result.get("files_generated", []),
            "saved_files": result.get("saved_files", {}),
        }

    except Exception as e:
        print("[API] Engine 3 error for user {}: {}".format(user.id[:8], str(e)))
        return JSONResponse(
            status_code=500,
            content={"status": "error", "engine": "preparation", "detail": str(e)},
        )


# ═══════════════════════════════════════
# APPLICATION TRACKER
# ═══════════════════════════════════════

@app.get("/tracker")
async def get_tracked_applications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get all tracked applications for user."""
    from models import ApplicationTracker
    apps = db.query(ApplicationTracker).filter(
        ApplicationTracker.user_id == user.id
    ).order_by(ApplicationTracker.created_at.desc()).all()

    return {
        "total": len(apps),
        "applications": [
            {
                "id": app.id,
                "company": app.company,
                "role": app.role,
                "job_url": app.job_url,
                "status": app.status,
                "ats_before": app.ats_before,
                "ats_after": app.ats_after,
                "ats_improvement": app.ats_improvement,
                "notes": app.notes,
                "applied_at": app.applied_at.isoformat() if app.applied_at else None,
                "created_at": app.created_at.isoformat() if app.created_at else None,
                "updated_at": app.updated_at.isoformat() if app.updated_at else None,
            }
            for app in apps
        ],
    }


@app.put("/tracker/{app_id}")
async def update_tracked_application(
    app_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    body: dict = None,
):
    """Update a tracked application (status, notes, etc.)."""
    from models import ApplicationTracker
    from datetime import datetime

    app = db.query(ApplicationTracker).filter(
        ApplicationTracker.id == app_id,
        ApplicationTracker.user_id == user.id,
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    if body is None:
        body = {}

    if "status" in body:
        valid_statuses = ["tailored", "applied", "interviewing", "offered", "rejected"]
        if body["status"] not in valid_statuses:
            raise HTTPException(status_code=400, detail="Invalid status. Must be one of: {}".format(", ".join(valid_statuses)))
        app.status = body["status"]
        if body["status"] == "applied" and not app.applied_at:
            app.applied_at = datetime.utcnow()

    if "notes" in body:
        app.notes = body["notes"]

    if "job_url" in body:
        app.job_url = body["job_url"]

    db.commit()
    db.refresh(app)

    return {
        "message": "Application updated",
        "application": {
            "id": app.id,
            "company": app.company,
            "role": app.role,
            "status": app.status,
            "notes": app.notes,
            "job_url": app.job_url,
        },
    }


@app.delete("/tracker/{app_id}")
async def delete_tracked_application(
    app_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a tracked application."""
    from models import ApplicationTracker

    app = db.query(ApplicationTracker).filter(
        ApplicationTracker.id == app_id,
        ApplicationTracker.user_id == user.id,
    ).first()

    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    db.delete(app)
    db.commit()

    return {"message": "Application deleted"}


# ─────────────────────────────────────
# WORKSPACE FILE ACCESS
# ─────────────────────────────────────

@app.get("/workspace-tree")
async def workspace_tree(user: User = Depends(get_current_user)):
    """List all files in user workspace."""
    user_workspace = get_user_workspace_dir(user)

    files = []
    for root, dirs, filenames in os.walk(user_workspace):
        for fname in filenames:
            full_path = os.path.join(root, fname)
            rel_path = os.path.relpath(full_path, user_workspace)
            files.append(rel_path)

    return {
        "file_count": len(files),
        "files": sorted(files),
    }


@app.get("/workspace/{filepath:path}")
async def get_workspace_file(
    filepath: str,
    user: User = Depends(get_current_user),
):
    """Read a file from user workspace."""
    user_workspace = get_user_workspace_dir(user)
    full_path = os.path.join(user_workspace, filepath)

    # Security: prevent path traversal
    real_path = os.path.realpath(full_path)
    real_workspace = os.path.realpath(user_workspace)
    if not real_path.startswith(real_workspace):
        raise HTTPException(status_code=403, detail="Access denied.")

    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="File not found: {}".format(filepath))

    try:
        if filepath.endswith(".json"):
            import json
            with open(full_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            return {"filepath": filepath, "type": "json", "content": data}
        else:
            with open(full_path, "r", encoding="utf-8") as f:
                content = f.read()
            return {"filepath": filepath, "type": "text", "content": content}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to read file: {}".format(str(e)))


@app.get("/workspace/{filepath:path}/pdf")
async def get_workspace_file_as_pdf(
    filepath: str,
    user: User = Depends(get_current_user),
):
    """Download a workspace file as PDF."""
    user_workspace = get_user_workspace_dir(user)
    full_path = os.path.join(user_workspace, filepath)

    # Security check
    real_path = os.path.realpath(full_path)
    real_workspace = os.path.realpath(user_workspace)
    if not real_path.startswith(real_workspace):
        raise HTTPException(status_code=403, detail="Access denied")

    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="File not found")

    try:
        with open(full_path, "r") as f:
            content = f.read()
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to read file")

    filename = os.path.basename(filepath).replace(".md", ".pdf").replace(".json", ".pdf")
    title = filename.replace(".pdf", "").replace("_", " ").title()

    pdf_bytes = markdown_to_pdf(content, title=title)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": "attachment; filename={}".format(filename),
        },
    )


@app.get("/resume/parsed")
async def get_parsed_resume(
    user: User = Depends(get_current_user),
):
    """Get parsed resume data."""
    user_workspace = get_user_workspace_dir(user)
    parsed = load_parsed_resume(user_workspace)

    if parsed is None:
        raise HTTPException(status_code=404, detail="No parsed resume found. Upload a resume first.")

    response_data = {k: v for k, v in parsed.items() if k != "raw_text"}
    response_data["has_raw_text"] = "raw_text" in parsed

    return response_data


# ─────────────────────────────────────
# DASHBOARD DATA
# ─────────────────────────────────────

@app.get("/dashboard")
async def get_dashboard(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get dashboard overview data for current user."""
    # Count applications
    app_count = db.query(Application).filter(Application.user_id == user.id).count()

    # Get recent applications
    recent_apps = db.query(Application).filter(
        Application.user_id == user.id
    ).order_by(Application.created_at.desc()).limit(5).all()

    # Count scout sessions
    scout_count = db.query(ScoutSession).filter(ScoutSession.user_id == user.id).count()

    # Count prep sessions
    prep_count = db.query(PrepSession).filter(PrepSession.user_id == user.id).count()

    # Check if user has API keys
    key_count = db.query(UserAPIKey).filter(
        UserAPIKey.user_id == user.id,
        UserAPIKey.is_active == True,
    ).count()

    # Check if resume is uploaded
    has_resume = db.query(Resume).filter(
        Resume.user_id == user.id,
        Resume.is_primary == True,
    ).first() is not None

    # Average ATS improvement
    avg_improvement = 0
    if app_count > 0:
        apps_with_scores = db.query(Application).filter(
            Application.user_id == user.id,
            Application.ats_improvement.isnot(None),
        ).all()
        if apps_with_scores:
            avg_improvement = sum(a.ats_improvement or 0 for a in apps_with_scores) // len(apps_with_scores)

    return {
        "user": {
            "name": user.full_name or user.username,
            "email": user.email,
        },
        "stats": {
            "total_applications": app_count,
            "total_scout_sessions": scout_count,
            "total_prep_sessions": prep_count,
            "avg_ats_improvement": avg_improvement,
            "api_keys_configured": key_count,
            "resume_uploaded": has_resume,
        },
        "recent_applications": [
            {
                "id": a.id,
                "company": a.company,
                "role": a.role_title,
                "ats_before": a.ats_score_before,
                "ats_after": a.ats_score_after,
                "improvement": a.ats_improvement,
                "status": a.status,
                "created_at": a.created_at.isoformat() if a.created_at else "",
            }
            for a in recent_apps
        ],
        "setup_complete": key_count > 0 and has_resume,
    }


# ─────────────────────────────────────
# HELPERS
# ─────────────────────────────────────

def _load_skill_gaps(user_workspace: str) -> list:
    """Load skill gaps from Engine 1 output if available."""
    gaps_path = os.path.join(user_workspace, "skill_gaps.md")
    if not os.path.exists(gaps_path):
        return []

    try:
        with open(gaps_path, "r") as f:
            content = f.read()
        gap_matches = re.findall(r'\|\s*\d+\s*\|\s*(.+?)\s*\|\s*(\d+)\s*\|', content)
        return [(skill.strip(), int(count)) for skill, count in gap_matches]
    except Exception:
        return []
