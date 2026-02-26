"""
Engine 3 — Preparation Engine (Lite) for AutoIntern.
Generates interview preparation package:
- Company intelligence report
- Day-by-day study plan
- Mock interview questions with guidance
- Master preparation document
"""

from __future__ import annotations

import json
import datetime
import os
from typing import Dict, List, Optional, Tuple

from config import WORKSPACE_DIR
from core.llm import call_llm
from core.tavily_client import search_company_info
from core.resume_parser import load_parsed_resume
from utils.file_io import save_markdown
from utils.sanitize import truncate_text


def run_preparation_engine(
    resume_path: str,
    job_description: str,
    company: str,
    role_title: str,
    days_until_interview: int = 5,
    skill_gaps: Optional[List] = None,
    output_dir: str = None,
) -> Dict:
    """
    Engine 3: Generate complete interview preparation package.

    Args:
        resume_path: Path to resume PDF
        job_description: Full job description text
        company: Company name
        role_title: Role title
        days_until_interview: Number of days to prepare
        skill_gaps: Optional list of skill gaps from Engine 1
        output_dir: Output directory (defaults to workspace)

    Returns:
        Dict with prep_dir, files_generated, company, days
    """
    if output_dir is None:
        output_dir = str(WORKSPACE_DIR)

    company_slug = company.lower().replace(" ", "_").replace(".", "").replace(",", "")
    prep_dir = os.path.join(output_dir, "interview_prep", company_slug)
    os.makedirs(prep_dir, exist_ok=True)

    print("=" * 50)
    print("[Engine 3] PREPARATION ENGINE STARTING")
    print("[Engine 3] Preparing for: {} at {}".format(role_title, company))
    print("[Engine 3] Days until interview: {}".format(days_until_interview))
    print("=" * 50)

    # Load parsed resume
    parsed = load_parsed_resume(output_dir)
    if parsed is None:
        parsed = {}
        print("[Engine 3] WARNING: No parsed resume found. Proceeding with limited data.")

    # Step 1: Company research
    print("\n[Engine 3] Step 1: Researching {}...".format(company))
    company_data = search_company_info(company)
    company_context = "\n\n".join([
        "Source: {}\n{}".format(r.get("source", ""), r.get("content", ""))
        for r in company_data[:6]
    ])

    company_intel = _generate_company_intel(company, role_title, company_context)

    # Step 2: Study plan
    print("\n[Engine 3] Step 2: Creating {}-day study plan...".format(days_until_interview))
    study_plan = _generate_study_plan(
        parsed, job_description, company, role_title,
        days_until_interview, skill_gaps or []
    )

    # Step 3: Mock interview questions
    print("\n[Engine 3] Step 3: Generating mock interview questions...")
    mock_interview = _generate_mock_interview(
        parsed, job_description, company, role_title, company_context
    )

    # Step 4: Master prep document
    print("\n[Engine 3] Step 4: Assembling master preparation document...")
    master_prep = _generate_master_prep(
        company_intel, study_plan, mock_interview,
        company, role_title, days_until_interview
    )

    # Save all files
    print("\n[Engine 3] Step 5: Saving preparation package...")
    files = {
        "company_intel.md": company_intel,
        "study_plan.md": study_plan,
        "mock_interview.md": mock_interview,
        "MASTER_PREP.md": master_prep,
    }

    saved_files = {}
    subdir = "interview_prep/{}".format(company_slug)
    for filename, content in files.items():
        saved_files[filename] = save_markdown(content, filename, subdir, base_dir=output_dir)

    print("\n" + "=" * 50)
    print("[Engine 3] COMPLETE")
    print("[Engine 3] {} files generated in {}".format(len(files), prep_dir))
    print("=" * 50)

    return {
        "prep_dir": prep_dir,
        "files_generated": list(files.keys()),
        "saved_files": saved_files,
        "company": company,
        "role": role_title,
        "days": days_until_interview,
    }


def _generate_company_intel(company: str, role: str, research_context: str) -> str:
    """Generate company intelligence report."""

    prompt = """Create a company intelligence brief for {company} to help prepare for a {role} interview.

RESEARCH DATA:
{context}

Write a detailed report with these sections:

1. **Company Overview** — What they do, their mission, company size, industry position
2. **Culture and Values** — What they care about, work environment
3. **Products and Technology** — Key products, tech stack if known
4. **Recent News** — Notable events, launches, partnerships in 2024-2025
5. **What They Look For** — Qualities and skills they value in candidates
6. **Smart Questions to Ask** — 5 thoughtful questions to ask the interviewer that show research

Be specific to {company}. Do not write generic advice.
If research data is limited, note what could not be confirmed.

Format as clean markdown.""".format(
        company=company,
        role=role,
        context=truncate_text(research_context, 3000),
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are a career research analyst. Write detailed, specific company briefs. Markdown format only.",
        temperature=0.3,
    )

    if isinstance(result, dict):
        result = result.get("raw_text", str(result))

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    header = """# Company Intelligence: {company}

**Role:** {role}
**Generated:** {now}

---

""".format(company=company, role=role, now=now)

    return header + str(result)


def _generate_study_plan(
    parsed: Dict, jd: str, company: str, role: str,
    days: int, skill_gaps: List
) -> str:
    """Generate day-by-day study plan."""

    # Format skill gaps
    if skill_gaps:
        gaps_str = ", ".join([
            g[0] if isinstance(g, (list, tuple)) else str(g)
            for g in skill_gaps[:10]
        ])
    else:
        gaps_str = "Not analyzed yet"

    skills_str = json.dumps(parsed.get("skills", {}))

    prompt = """Create a {days}-day interview preparation study plan for {role} at {company}.

JOB DESCRIPTION:
{jd}

CANDIDATE CURRENT SKILLS:
{skills}

SKILL GAPS TO ADDRESS:
{gaps}

For each day, provide:
- **Day Theme** (e.g., "Technical Fundamentals", "Behavioral Prep", "System Design")
- **Morning Session (2 hours):** Specific study tasks with exact topics
- **Afternoon Session (2 hours):** Practice and application tasks
- **Evening Session (1 hour):** Review and light preparation

IMPORTANT:
- Be ACTIONABLE — name specific topics, not vague "study algorithms"
- Include specific resources where possible (LeetCode problem categories, documentation pages, YouTube channels)
- Day 1 should cover fundamentals and most critical gaps
- Last day should be review and mock practice only
- Include behavioral prep (STAR method practice) on at least one day
- Include company-specific preparation on at least one day

Format as clean markdown with clear day headers.""".format(
        days=days,
        role=role,
        company=company,
        jd=truncate_text(jd, 1500),
        skills=truncate_text(skills_str, 500),
        gaps=gaps_str,
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are an expert interview coach. Create actionable, specific study plans. Markdown format only.",
        temperature=0.4,
    )

    if isinstance(result, dict):
        result = result.get("raw_text", str(result))

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    header = """# {days}-Day Study Plan

**Role:** {role} at {company}
**Generated:** {now}

---

""".format(days=days, role=role, company=company, now=now)

    return header + str(result)


def _generate_mock_interview(
    parsed: Dict, jd: str, company: str, role: str, company_context: str
) -> str:
    """Generate mock interview questions with answer guidance."""

    resume_data = {k: v for k, v in parsed.items() if k != "raw_text"}

    prompt = """Generate a complete mock interview for {role} at {company}.

JOB DESCRIPTION:
{jd}

CANDIDATE RESUME:
{resume}

COMPANY INFO:
{company_info}

Generate exactly 20 questions organized in these categories:

**TECHNICAL QUESTIONS (8 questions)**
- Based on skills mentioned in the job description
- Range from basic to intermediate difficulty
- Include at least 1 system design question if applicable

**BEHAVIORAL QUESTIONS (7 questions)**
- Use STAR method framework
- Reference SPECIFIC experiences from the candidate resume they could use in answers
- Must include: handling conflict, leadership/initiative, dealing with failure, teamwork, time management

**COMPANY-SPECIFIC QUESTIONS (5 questions)**
- About their products, values, recent developments
- "Why {company}?" type questions
- Role-specific questions showing domain knowledge

FOR EACH QUESTION provide:
1. The question
2. **Why they ask this** — what the interviewer is evaluating
3. **Key points to hit** — 3-4 bullet points for a strong answer
4. **Example answer framework** — using the candidate actual experience where possible

Format as clean markdown with clear section headers and numbered questions.""".format(
        role=role,
        company=company,
        jd=truncate_text(jd, 1500),
        resume=truncate_text(json.dumps(resume_data, indent=2), 2000),
        company_info=truncate_text(company_context, 1000),
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are a senior interview coach. Generate realistic, specific interview questions with actionable guidance. Markdown format only.",
        temperature=0.4,
    )

    if isinstance(result, dict):
        result = result.get("raw_text", str(result))

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    header = """# Mock Interview Questions

**Role:** {role} at {company}
**Total Questions:** 20
**Generated:** {now}

---

""".format(role=role, company=company, now=now)

    return header + str(result)


def _generate_master_prep(
    intel: str, plan: str, interview: str,
    company: str, role: str, days: int
) -> str:
    """Combine all preparation materials into master document."""

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

    master = """# MASTER PREPARATION PACKAGE

## {role} at {company}
### Generated: {now}

---

> This document contains your complete interview preparation package.
> Work through each section systematically over the next {days} days.

---

## Table of Contents

1. [Company Intelligence](#company-intelligence)
2. [Study Plan](#study-plan)
3. [Mock Interview Questions](#mock-interview-questions)
4. [Pre-Interview Checklist](#pre-interview-checklist)

---

{intel}

---

{plan}

---

{interview}

---

## Pre-Interview Checklist

- [ ] Researched company thoroughly (read Company Intelligence above)
- [ ] Completed all study plan days
- [ ] Practiced all 20 mock questions out loud
- [ ] Prepared 5 questions to ask the interviewer
- [ ] Tested tech setup (camera, mic, internet) if virtual interview
- [ ] Prepared professional outfit
- [ ] Reviewed resume and can speak to every bullet point
- [ ] Practiced STAR stories for all behavioral questions
- [ ] Reviewed company recent news
- [ ] Gotten a good night sleep the night before

---

## Final Tips

1. **Arrive 10 minutes early** (or log in 5 minutes early for virtual)
2. **Bring copies of your resume** (physical interviews)
3. **Use the STAR method** for every behavioral answer
4. **Ask thoughtful questions** — shows genuine interest
5. **Send a thank you email** within 24 hours after the interview

---

*Generated by AutoIntern — AI Career Autopilot*
""".format(
        role=role,
        company=company,
        now=now,
        days=days,
        intel=intel,
        plan=plan,
        interview=interview,
    )

    return master
