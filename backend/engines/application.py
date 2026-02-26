"""
Engine 2 — Application Engine for AutoIntern.
Tailors resume for specific job, generates ATS before/after scores,
cover letter, cold email, and LinkedIn message.

This engine produces the demo money shot: ATS Score 42 -> 91
"""

from __future__ import annotations

import json
import datetime
import os
from typing import Dict, Optional

from config import WORKSPACE_DIR
from core.llm import call_llm
from core.ats_scorer import score_ats, get_score_summary
from core.resume_parser import parse_resume, load_parsed_resume
from utils.file_io import save_markdown, read_markdown, append_to_file
from utils.sanitize import truncate_text


def run_application_engine(
    resume_path: str,
    job_description: str,
    company: str,
    role_title: str,
    output_dir: str = None,
) -> Dict:
    """
    Engine 2: Tailor resume and generate complete application package.

    Args:
        resume_path: Path to resume PDF
        job_description: Full job description text
        company: Company name
        role_title: Role title
        output_dir: Output directory (defaults to workspace)

    Returns:
        Dict with before_ats, after_ats, improvement, and file paths
    """
    if output_dir is None:
        output_dir = str(WORKSPACE_DIR)

    company_slug = company.lower().replace(" ", "_").replace(".", "").replace(",", "")

    print("=" * 50)
    print("[Engine 2] APPLICATION ENGINE STARTING")
    print("[Engine 2] Target: {} at {}".format(role_title, company))
    print("=" * 50)

    # Step 1: Load or parse resume
    print("\n[Engine 2] Step 1: Loading resume...")
    parsed = load_parsed_resume(output_dir)
    if parsed is None:
        print("[Engine 2] No cached resume. Parsing PDF...")
        parsed = parse_resume(resume_path, output_dir)

    raw_resume_text = parsed.get("raw_text", "")
    if not raw_resume_text:
        print("[Engine 2] WARNING: No raw text in parsed resume.")
        raw_resume_text = json.dumps(parsed, indent=2)

    # Step 2: Score BEFORE tailoring
    print("\n[Engine 2] Step 2: Scoring original resume (BEFORE)...")
    before_score = score_ats(raw_resume_text, job_description)
    print("[Engine 2] BEFORE ATS Score: {}/100".format(before_score.get("total_score", 0)))

    # Step 3: Tailor resume
    print("\n[Engine 2] Step 3: Tailoring resume with AI...")
    missing_keywords = before_score.get("missing_keywords", [])
    tailored_resume = _tailor_resume(parsed, job_description, company, role_title, missing_keywords)

    # Step 4: Score AFTER tailoring
    print("\n[Engine 2] Step 4: Scoring tailored resume (AFTER)...")
    after_score = score_ats(tailored_resume, job_description)
    print("[Engine 2] AFTER ATS Score: {}/100".format(after_score.get("total_score", 0)))

    improvement = after_score.get("total_score", 0) - before_score.get("total_score", 0)
    print("[Engine 2] IMPROVEMENT: +{} points".format(improvement))

    # Step 5: Generate cover letter
    print("\n[Engine 2] Step 5: Generating cover letter...")
    cover_letter = _generate_cover_letter(parsed, job_description, company, role_title)

    # Step 6: Generate cold email
    print("\n[Engine 2] Step 6: Generating cold email...")
    cold_email = _generate_cold_email(parsed, company, role_title)

    # Step 7: Generate LinkedIn message
    print("\n[Engine 2] Step 7: Generating LinkedIn message...")
    linkedin_msg = _generate_linkedin_message(parsed, company, role_title)

    # Step 8: Generate ATS report
    print("\n[Engine 2] Step 8: Generating ATS report...")
    ats_report = _generate_ats_report(before_score, after_score, company, role_title)

    # Step 9: Save all files
    print("\n[Engine 2] Step 9: Saving all files...")

    saved_files = {}

    saved_files["tailored_resume"] = save_markdown(
        tailored_resume, "{}_resume.md".format(company_slug), "tailored_resumes", base_dir=output_dir
    )
    saved_files["ats_report"] = save_markdown(
        ats_report, "{}_ats_report.md".format(company_slug), "tailored_resumes", base_dir=output_dir
    )
    saved_files["cover_letter"] = save_markdown(
        cover_letter, "{}_cover_letter.md".format(company_slug), "cover_letters", base_dir=output_dir
    )
    saved_files["cold_email"] = save_markdown(
        cold_email, "{}_cold_email.md".format(company_slug), "cover_letters", base_dir=output_dir
    )
    saved_files["linkedin"] = save_markdown(
        linkedin_msg, "{}_linkedin.md".format(company_slug), "cover_letters", base_dir=output_dir
    )

    # Step 10: Update application tracker
    print("\n[Engine 2] Step 10: Updating tracker...")
    _update_tracker(company, role_title, after_score.get("total_score", 0), output_dir)

    print("\n" + "=" * 50)
    print("[Engine 2] COMPLETE")
    print("[Engine 2] ATS Score: {} -> {} (+{})".format(
        before_score.get("total_score", 0),
        after_score.get("total_score", 0),
        improvement,
    ))
    print("[Engine 2] Files saved: {}".format(len(saved_files)))
    print("=" * 50)

    return {
        "before_ats": before_score,
        "after_ats": after_score,
        "improvement": improvement,
        "company": company,
        "role": role_title,
        "saved_files": saved_files,
    }


def _tailor_resume(
    parsed: Dict, jd: str, company: str, role: str, missing_keywords: list
) -> str:
    """Tailor resume content for a specific job using LLM."""

    resume_data = {k: v for k, v in parsed.items() if k != "raw_text"}

    prompt = """You are an expert resume writer specializing in ATS optimization.

TASK: Rewrite this resume to be highly targeted for the following position.

ORIGINAL RESUME DATA:
{resume}

TARGET POSITION: {role} at {company}

JOB DESCRIPTION:
{jd}

KEYWORDS CURRENTLY MISSING FROM RESUME (must incorporate naturally):
{missing}

RULES:
1. Use X-Y-Z format for bullets: "Accomplished [X] as measured by [Y], by doing [Z]"
2. Add quantified metrics where reasonable (estimate conservatively, do not fabricate)
3. Rewrite professional summary to directly address this role
4. Reorder experience bullets so most relevant appear first
5. Incorporate missing keywords NATURALLY — do not keyword stuff
6. Keep content to approximately 1 page length
7. DO NOT fabricate experience or skills the candidate does not have
8. If a missing keyword relates to partial knowledge, phrase honestly
   (e.g., "Exposure to Kubernetes" or "Familiar with Docker basics")
9. Include all sections: Contact, Summary, Education, Experience, Projects, Skills

OUTPUT: Write a complete resume in clean markdown format.
Start with the candidate name as a heading.
No explanations before or after. Just the resume.""".format(
        resume=truncate_text(json.dumps(resume_data, indent=2), 3000),
        role=role,
        company=company,
        jd=truncate_text(jd, 2000),
        missing=", ".join(missing_keywords[:15]),
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are a professional resume writer. Output only a clean ATS-friendly markdown resume. No commentary.",
        temperature=0.4,
    )

    if isinstance(result, dict):
        return result.get("raw_text", json.dumps(result))
    return str(result)


def _generate_cover_letter(parsed: Dict, jd: str, company: str, role: str) -> str:
    """Generate targeted cover letter."""

    name = parsed.get("name", "Candidate")
    education = json.dumps(parsed.get("education", []))
    experience = json.dumps(parsed.get("experience", [])[:2])
    skills = json.dumps(parsed.get("skills", {}))

    prompt = """Write a cover letter for {role} at {company}.

CANDIDATE INFO:
Name: {name}
Education: {education}
Key Experience: {experience}
Top Skills: {skills}

JOB DESCRIPTION:
{jd}

REQUIREMENTS:
- 250-300 words
- Professional but natural tone
- Reference specific projects and experience from the resume
- Show genuine knowledge of the company
- End with a clear call to action
- Format as a proper letter with date and signature line

Do NOT start with "I am writing to express my interest."
Start with something specific about the company or role that shows research.""".format(
        role=role,
        company=company,
        name=name,
        education=truncate_text(education, 500),
        experience=truncate_text(experience, 800),
        skills=truncate_text(skills, 400),
        jd=truncate_text(jd, 1500),
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are a career coach who writes compelling cover letters. Output the letter only in markdown. No commentary.",
        temperature=0.5,
    )

    if isinstance(result, dict):
        return result.get("raw_text", str(result))
    return str(result)


def _generate_cold_email(parsed: Dict, company: str, role: str) -> str:
    """Generate cold email to recruiter or hiring manager."""

    name = parsed.get("name", "Candidate")

    prompt = """Write a short cold email from {name} to a hiring manager at {company} about the {role} position.

Keep it under 150 words. Be specific, not generic. Reference 1-2 relevant qualifications from the candidate background.
Include a subject line.
Professional but warm tone.
End with a clear ask.""".format(name=name, company=company, role=role)

    result = call_llm(prompt=prompt, temperature=0.4)

    if isinstance(result, dict):
        return result.get("raw_text", str(result))
    return str(result)


def _generate_linkedin_message(parsed: Dict, company: str, role: str) -> str:
    """Generate LinkedIn connection request message."""

    name = parsed.get("name", "Candidate")

    prompt = """Write a LinkedIn connection request message from {name} to someone at {company} about the {role} position.

Must be under 280 characters (LinkedIn limit for connection requests).
Be specific and professional. Mention one relevant qualification.""".format(
        name=name, company=company, role=role
    )

    result = call_llm(prompt=prompt, temperature=0.4)

    if isinstance(result, dict):
        return result.get("raw_text", str(result))
    return str(result)


def _generate_ats_report(before: Dict, after: Dict, company: str, role: str) -> str:
    """Generate detailed ATS comparison report."""

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    improvement = after.get("total_score", 0) - before.get("total_score", 0)

    before_total = before.get("total_score", 0)
    after_total = after.get("total_score", 0)

    if after_total >= 80:
        verdict = "STRONG ATS MATCH — Likely to pass automated screening"
    elif after_total >= 60:
        verdict = "GOOD MATCH — Should pass most ATS filters"
    else:
        verdict = "NEEDS MORE WORK — Consider further optimization"

    matched_str = ", ".join(after.get("matched_keywords", [])[:20])
    missing_str = ", ".join(after.get("missing_keywords", [])[:10])

    report = """# ATS Optimization Report

**Company:** {company}
**Role:** {role}
**Generated:** {now}

---

## Score Comparison

| Metric | Before | After | Change |
|--------|--------|-------|--------|
| **Overall ATS Score** | **{b_total}** | **{a_total}** | **+{improvement}** |
| Keyword Match | {b_kw} | {a_kw} | +{d_kw} |
| Format Score | {b_fmt} | {a_fmt} | +{d_fmt} |
| Action Verbs | {b_verb} | {a_verb} | +{d_verb} |
| Quantification | {b_quant} | {a_quant} | +{d_quant} |

---

## Keywords Now Matched

{matched}

## Still Missing

{missing}

---

## Format Checks (After Tailoring)

| Check | Status |
|-------|--------|
{format_rows}

---

## Verdict

{verdict}

""".format(
        company=company,
        role=role,
        now=now,
        b_total=before_total,
        a_total=after_total,
        improvement=improvement,
        b_kw=before.get("keyword_score", 0),
        a_kw=after.get("keyword_score", 0),
        d_kw=after.get("keyword_score", 0) - before.get("keyword_score", 0),
        b_fmt=before.get("format_score", 0),
        a_fmt=after.get("format_score", 0),
        d_fmt=after.get("format_score", 0) - before.get("format_score", 0),
        b_verb=before.get("verb_score", 0),
        a_verb=after.get("verb_score", 0),
        d_verb=after.get("verb_score", 0) - before.get("verb_score", 0),
        b_quant=before.get("quantification_score", 0),
        a_quant=after.get("quantification_score", 0),
        d_quant=after.get("quantification_score", 0) - before.get("quantification_score", 0),
        matched=matched_str if matched_str else "None",
        missing=missing_str if missing_str else "None",
        format_rows=_format_checks_table(after.get("format_checks", {})),
        verdict=verdict,
    )

    return report


def _format_checks_table(checks: Dict) -> str:
    """Generate format checks table rows."""
    rows = ""
    labels = {
        "has_email": "Email Address",
        "has_phone": "Phone Number",
        "has_education": "Education Section",
        "has_experience_section": "Experience Section",
        "has_skills_section": "Skills Section",
        "reasonable_length": "Appropriate Length",
        "has_links": "Portfolio/LinkedIn Links",
    }
    for key, label in labels.items():
        status = "PASS" if checks.get(key, False) else "FAIL"
        rows += "| {} | {} |\n".format(label, status)
    return rows


def _update_tracker(company: str, role: str, ats_score: int, output_dir: str):
    """Add entry to application tracker."""

    tracker_dir = os.path.join(str(output_dir), "tracker")
    tracker_path = os.path.join(tracker_dir, "applications.md")
    os.makedirs(tracker_dir, exist_ok=True)

    # Create header if file doesn't exist
    if not os.path.exists(tracker_path):
        header = """# Application Tracker

| # | Company | Role | ATS Score | Status | Date |
|---|---------|------|-----------|--------|------|
"""
        with open(tracker_path, "w", encoding="utf-8") as f:
            f.write(header)

    # Count existing entries
    with open(tracker_path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    entry_count = 0
    for line in lines:
        if line.startswith("|") and not line.startswith("| #") and not line.startswith("|--"):
            entry_count += 1

    date = datetime.datetime.now().strftime("%Y-%m-%d")
    entry = "| {} | {} | {} | {}/100 | Ready | {} |\n".format(
        entry_count + 1, company, role, ats_score, date
    )

    with open(tracker_path, "a", encoding="utf-8") as f:
        f.write(entry)

    print("[Engine 2] Tracker updated: {} - {}".format(company, role))
