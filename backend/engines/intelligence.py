"""
Engine 1 — Intelligence Engine for AutoIntern.
Finds internships, scores them against resume, ranks by match quality.
Identifies skill gaps across all listings.
"""

from __future__ import annotations

import json
import datetime
from typing import Dict, List, Optional, Tuple
from collections import Counter

from config import WORKSPACE_DIR
from core.llm import call_llm
from core.resume_parser import parse_resume, get_skills_flat, load_parsed_resume
from core.tavily_client import search_internships
from utils.file_io import save_markdown
from utils.sanitize import truncate_text


def run_intelligence_engine(
    resume_path: str,
    target_role: str,
    location: str = "",
    output_dir: str = None,
) -> Dict:
    """
    Engine 1: Find and rank internships by match quality.

    Args:
        resume_path: Path to resume PDF
        target_role: Target role (e.g., "software engineer")
        location: Optional location filter
        output_dir: Output directory (defaults to workspace)

    Returns:
        Dict with listings, skill_gaps, and total_found
    """
    if output_dir is None:
        output_dir = str(WORKSPACE_DIR)

    print("=" * 50)
    print("[Engine 1] INTELLIGENCE ENGINE STARTING")
    print("=" * 50)

    # Step 1: Parse resume (or load existing)
    print("\n[Engine 1] Step 1: Loading resume...")
    parsed = load_parsed_resume(output_dir)
    if parsed is None:
        print("[Engine 1] No cached resume found. Parsing PDF...")
        parsed = parse_resume(resume_path, output_dir)
    
    user_skills = get_skills_flat(parsed)
    print("[Engine 1] Found {} skills: {}".format(len(user_skills), ", ".join(user_skills[:10])))

    # Step 2: Search internships
    print("\n[Engine 1] Step 2: Searching internships...")
    listings = search_internships(target_role, location)

    if not listings:
        print("[Engine 1] No results with location. Trying broader search...")
        listings = search_internships(target_role)

    if not listings:
        print("[Engine 1] WARNING: No internships found.")
        _save_empty_report(output_dir, target_role, location)
        return {"listings": [], "skill_gaps": [], "total_found": 0}

    print("[Engine 1] Found {} listings".format(len(listings)))

    # Step 3: Score each listing
    print("\n[Engine 1] Step 3: Scoring {} listings...".format(len(listings)))
    scored_listings = []

    for i, listing in enumerate(listings):
        print("[Engine 1] Scoring {}/{}:  {}".format(i + 1, len(listings), listing.get("title", "Unknown")[:50]))
        score_result = _score_listing(parsed, user_skills, listing)
        scored_listings.append({
            "title": listing.get("title", "Unknown"),
            "url": listing.get("url", ""),
            "content": listing.get("content", ""),
            "source": listing.get("source", ""),
            "match_score": score_result.get("match_score", 50),
            "matching_skills": score_result.get("matching_skills", []),
            "missing_skills": score_result.get("missing_skills", []),
            "experience_relevance": score_result.get("experience_relevance", "unknown"),
            "match_summary": score_result.get("match_summary", "Could not analyze."),
        })

    # Step 4: Rank by score
    scored_listings.sort(key=lambda x: x.get("match_score", 0), reverse=True)

    # Step 5: Aggregate skill gaps
    print("\n[Engine 1] Step 4: Analyzing skill gaps...")
    all_missing = []
    for listing in scored_listings:
        missing = listing.get("missing_skills", [])
        if isinstance(missing, list):
            all_missing.extend([s.lower().strip() for s in missing if isinstance(s, str)])

    gap_counts = Counter(all_missing)
    top_gaps = gap_counts.most_common(15)

    # Step 6: Generate and save reports
    print("\n[Engine 1] Step 5: Generating reports...")
    scout_report = _generate_scout_report(scored_listings, target_role, location)
    skill_gaps_report = _generate_skill_gaps_report(top_gaps, user_skills)

    save_markdown(scout_report, "scout_report_latest.md", base_dir=output_dir)
    save_markdown(skill_gaps_report, "skill_gaps.md", base_dir=output_dir)

    print("\n" + "=" * 50)
    print("[Engine 1] COMPLETE")
    print("[Engine 1] {} internships found and ranked".format(len(scored_listings)))
    print("[Engine 1] Top match: {} (Score: {})".format(
        scored_listings[0].get("title", "Unknown")[:40],
        scored_listings[0].get("match_score", 0),
    ))
    print("=" * 50)

    return {
        "listings": scored_listings,
        "skill_gaps": top_gaps,
        "total_found": len(scored_listings),
    }


def _score_listing(parsed_resume: Dict, user_skills: List[str], listing: Dict) -> Dict:
    """Score a single listing against the resume using LLM."""

    skills_str = ", ".join(user_skills[:20])
    education_str = json.dumps(parsed_resume.get("education", []), indent=2)
    experience_str = json.dumps(parsed_resume.get("experience", [])[:3], indent=2)

    prompt = """Score how well this candidate matches this internship. Be realistic.

CANDIDATE SKILLS: {skills}

CANDIDATE EDUCATION:
{education}

CANDIDATE EXPERIENCE (recent):
{experience}

INTERNSHIP:
Title: {title}
Description: {description}

Return ONLY valid JSON:
{{
    "match_score": <integer 0-100>,
    "matching_skills": ["skill1", "skill2", "skill3"],
    "missing_skills": ["skill1", "skill2"],
    "experience_relevance": "high" or "medium" or "low",
    "match_summary": "One sentence explaining the match quality"
}}""".format(
        skills=skills_str,
        education=truncate_text(education_str, 500),
        experience=truncate_text(experience_str, 800),
        title=listing.get("title", "Unknown"),
        description=truncate_text(listing.get("content", "No description"), 1000),
    )

    result = call_llm(
        prompt=prompt,
        system_prompt="You are a career matching expert. Score realistically. Return only valid JSON. No explanations.",
        expect_json=True,
        temperature=0.2,
    )

    # Validate match_score
    if isinstance(result, dict):
        score = result.get("match_score", 50)
        if not isinstance(score, int) or score < 0 or score > 100:
            result["match_score"] = 50
    else:
        result = {"match_score": 50, "matching_skills": [], "missing_skills": [],
                  "experience_relevance": "unknown", "match_summary": "Could not analyze."}

    return result


def _generate_scout_report(listings: List[Dict], role: str, location: str) -> str:
    """Generate markdown scout report."""

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

    report = """# Scout Report — Internship Search Results

**Target Role:** {role}
**Location:** {location}
**Total Found:** {total}
**Generated:** {now}

---

## Ranked Results

""".format(
        role=role,
        location=location if location else "Any",
        total=len(listings),
        now=now,
    )

    for i, listing in enumerate(listings, 1):
        score = listing.get("match_score", 0)

        if isinstance(score, int) and score >= 70:
            level = "HIGH MATCH"
        elif isinstance(score, int) and score >= 50:
            level = "MODERATE MATCH"
        else:
            level = "LOW MATCH"

        matching = listing.get("matching_skills", [])
        missing = listing.get("missing_skills", [])

        matching_str = ", ".join(matching) if isinstance(matching, list) and matching else "N/A"
        missing_str = ", ".join(missing) if isinstance(missing, list) and missing else "N/A"

        report += """### {num}. {title} [{level}]
- **Match Score:** {score}/100
- **Source:** [{source}]({url})
- **Matching Skills:** {matching}
- **Missing Skills:** {missing}
- **Relevance:** {relevance}
- **Summary:** {summary}

""".format(
            num=i,
            title=listing.get("title", "Unknown"),
            level=level,
            score=score,
            source=listing.get("source", "Link"),
            url=listing.get("url", "#"),
            matching=matching_str,
            missing=missing_str,
            relevance=listing.get("experience_relevance", "N/A"),
            summary=listing.get("match_summary", "N/A"),
        )

    return report


def _generate_skill_gaps_report(top_gaps: List[Tuple], user_skills: List[str]) -> str:
    """Generate skill gaps markdown report."""

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")

    report = """# Skill Gap Analysis

**Your Current Skills ({count}):** {skills}
**Generated:** {now}

---

## Most In-Demand Skills You Are Missing

| Rank | Skill | Demand (listings) |
|------|-------|-------------------|
""".format(
        count=len(user_skills),
        skills=", ".join(user_skills[:20]),
        now=now,
    )

    for i, (skill, count) in enumerate(top_gaps, 1):
        report += "| {} | {} | {} |\n".format(i, skill, count)

    report += """
---

## Recommendation

Focus on the top 5 skills listed above. Even basic familiarity can significantly improve your match scores. Consider:

1. **Online courses** — Coursera, Udemy, freeCodeCamp
2. **Hands-on projects** — Build something small using each skill
3. **Documentation** — Read official docs for tools/frameworks
4. **Practice** — LeetCode for algorithms, mock projects for frameworks

"""

    return report


def _save_empty_report(output_dir: str, role: str, location: str):
    """Save empty report when no results found."""
    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    report = """# Scout Report — No Results

**Target Role:** {role}
**Location:** {location}
**Generated:** {now}

No internships found matching your criteria. Try:
- Broadening your search terms
- Removing location filter
- Using different role keywords
""".format(role=role, location=location, now=now)

    save_markdown(report, "scout_report_latest.md", base_dir=output_dir)
