"""
Resume Parser for AutoIntern.
Extracts text from PDF and parses into structured JSON using LLM.
"""

from __future__ import annotations

import json
import os
from typing import Dict, List, Optional
import fitz  # PyMuPDF
from config import WORKSPACE_DIR
from core.llm import call_llm
from utils.sanitize import truncate_text


def extract_text_from_pdf(pdf_path: str) -> str:
    """
    Extract raw text from a PDF file.

    Args:
        pdf_path: Path to PDF file

    Returns:
        Extracted text as string

    Raises:
        FileNotFoundError: If PDF doesn't exist
        ValueError: If extraction returns too little text
    """
    if not os.path.exists(pdf_path):
        raise FileNotFoundError("PDF not found: {}".format(pdf_path))

    doc = fitz.open(pdf_path)
    text = ""
    for page in doc:
        text += page.get_text()
    doc.close()

    text = text.strip()

    if len(text) < 50:
        raise ValueError(
            "PDF extraction returned too little text ({} chars). "
            "PDF might be image-based or corrupted.".format(len(text))
        )

    print("[Parser] Extracted {} chars from PDF".format(len(text)))
    return text


def parse_resume(pdf_path: str, output_dir: str = None) -> Dict:
    """
    Parse a resume PDF into structured JSON.

    Args:
        pdf_path: Path to resume PDF
        output_dir: Directory to save parsed JSON (defaults to workspace)

    Returns:
        Dict with structured resume data
    """
    if output_dir is None:
        output_dir = str(WORKSPACE_DIR)

    # Step 1: Extract raw text
    raw_text = extract_text_from_pdf(pdf_path)

    # Step 2: Use LLM to parse into structure
    prompt = """Parse this resume into structured JSON format.

RESUME TEXT:
{}

Return ONLY valid JSON with this exact structure:
{{
    "name": "Full Name",
    "email": "email@example.com",
    "phone": "phone number or null",
    "linkedin": "linkedin url or null",
    "summary": "professional summary if present, else empty string",
    "education": [
        {{
            "institution": "University Name",
            "degree": "Degree Type",
            "field": "Field of Study",
            "graduation_date": "Date or Expected Date",
            "gpa": "GPA if mentioned, else null"
        }}
    ],
    "experience": [
        {{
            "title": "Job Title",
            "company": "Company Name",
            "dates": "Date Range",
            "bullets": ["bullet point 1", "bullet point 2"]
        }}
    ],
    "projects": [
        {{
            "name": "Project Name",
            "description": "Brief description",
            "technologies": ["tech1", "tech2"]
        }}
    ],
    "skills": {{
        "languages": ["Python", "Java"],
        "frameworks": ["React", "FastAPI"],
        "tools": ["Git", "AWS"],
        "other": ["Machine Learning", "Data Analysis"]
    }},
    "certifications": ["cert1", "cert2"]
}}

IMPORTANT: Return ONLY the JSON object. No explanations. No markdown fences.""".format(
        truncate_text(raw_text, 4000)
    )

    print("[Parser] Sending resume to LLM for parsing...")
    parsed = call_llm(
        prompt=prompt,
        system_prompt="You are a resume parser. Return only valid JSON. No explanations. No markdown.",
        expect_json=True,
        temperature=0.1,
    )

    # Ensure raw_text is preserved even if LLM drops it
    if isinstance(parsed, dict):
        parsed["raw_text"] = raw_text
    else:
        parsed = {"raw_text": raw_text, "parse_failed": True}

    # Save outputs
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "parsed_resume.json")

    with open(output_path, "w") as f:
        json.dump(parsed, f, indent=2)

    print("[Parser] Saved parsed resume to {}".format(output_path))
    return parsed


def get_skills_flat(parsed_resume: Dict) -> List[str]:
    """
    Get flat list of all skills from parsed resume.

    Args:
        parsed_resume: Dict from parse_resume()

    Returns:
        List of lowercase skill strings
    """
    skills = parsed_resume.get("skills", {})

    all_skills = []

    if isinstance(skills, dict):
        for category in skills.values():
            if isinstance(category, list):
                all_skills.extend(category)
    elif isinstance(skills, list):
        all_skills = skills

    # Also extract technologies from projects
    projects = parsed_resume.get("projects", [])
    if isinstance(projects, list):
        for project in projects:
            if isinstance(project, dict):
                techs = project.get("technologies", [])
                if isinstance(techs, list):
                    all_skills.extend(techs)

    # Clean and deduplicate
    cleaned = list(set([s.lower().strip() for s in all_skills if isinstance(s, str) and s.strip()]))
    return sorted(cleaned)


def load_parsed_resume(output_dir: str = None) -> Optional[Dict]:
    """
    Load previously parsed resume from JSON file.

    Args:
        output_dir: Directory where parsed_resume.json is saved

    Returns:
        Parsed resume dict or None if not found
    """
    if output_dir is None:
        output_dir = str(WORKSPACE_DIR)

    path = os.path.join(output_dir, "parsed_resume.json")

    if not os.path.exists(path):
        print("[Parser] No parsed resume found at {}".format(path))
        return None

    try:
        with open(path, "r") as f:
            data = json.load(f)
        print("[Parser] Loaded parsed resume from {}".format(path))
        return data
    except (json.JSONDecodeError, IOError) as e:
        print("[Parser] Failed to load parsed resume: {}".format(str(e)))
        return None
