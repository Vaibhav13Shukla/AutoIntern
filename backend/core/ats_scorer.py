"""
Deterministic ATS (Applicant Tracking System) Scorer for AutoIntern.
Scores resume against job description WITHOUT using LLM.
Produces reproducible, explainable scores with detailed breakdown.

This is the demo money shot: "ATS Score: 42 -> 91"
"""

from __future__ import annotations

import re
from typing import Dict, List, Set, Tuple


# Common words to ignore when extracting keywords
STOP_WORDS = {
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
    'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
    'by', 'from', 'as', 'into', 'through', 'during', 'before', 'after',
    'will', 'can', 'should', 'would', 'could', 'may', 'might', 'shall',
    'we', 'you', 'they', 'our', 'your', 'their', 'this', 'that', 'these',
    'have', 'has', 'had', 'do', 'does', 'did', 'about', 'up', 'out',
    'if', 'not', 'no', 'so', 'what', 'which', 'who', 'whom', 'how',
    'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other',
    'some', 'such', 'than', 'too', 'very', 'just', 'also', 'now',
    'work', 'working', 'worked', 'ability', 'team', 'teams',
    'strong', 'excellent', 'good', 'well', 'must', 'required',
    'including', 'using', 'used', 'use', 'new', 'first',
    'need', 'needs', 'make', 'made', 'like', 'get', 'got',
    'one', 'two', 'three', 'year', 'years', 'day', 'days',
    'role', 'position', 'job', 'company', 'looking', 'join',
    'responsible', 'responsibilities', 'qualifications', 'requirements',
    'preferred', 'minimum', 'plus', 'bonus', 'nice', 'ideal',
    'experience', 'experienced', 'knowledge', 'understanding',
}

# Action verbs that ATS systems look for
ACTION_VERBS = [
    'developed', 'built', 'designed', 'implemented', 'created',
    'managed', 'led', 'analyzed', 'improved', 'reduced',
    'increased', 'automated', 'optimized', 'deployed', 'launched',
    'architected', 'engineered', 'integrated', 'maintained', 'migrated',
    'refactored', 'resolved', 'scaled', 'streamlined', 'tested',
    'collaborated', 'coordinated', 'delivered', 'executed', 'facilitated',
    'mentored', 'organized', 'planned', 'presented', 'published',
    'researched', 'spearheaded', 'supervised', 'trained', 'transformed',
]


def score_ats(resume_text: str, job_description: str) -> Dict:
    """
    Score a resume against a job description using deterministic rules.
    No LLM calls — fully local and reproducible.

    Args:
        resume_text: Full text of the resume
        job_description: Full text of the job description

    Returns:
        Dict with total_score, sub-scores, matched/missing keywords, and checks
    """
    if not resume_text or not job_description:
        return {
            "total_score": 0,
            "keyword_score": 0,
            "format_score": 0,
            "verb_score": 0,
            "quantification_score": 0,
            "matched_keywords": [],
            "missing_keywords": [],
            "format_checks": {},
            "details": "Empty resume or job description provided.",
        }

    # 1. Keyword Match (40% weight)
    jd_keywords = extract_keywords(job_description)
    resume_keywords = extract_keywords(resume_text)

    matched = sorted(list(jd_keywords.intersection(resume_keywords)))
    missing = sorted(list(jd_keywords - resume_keywords))

    if len(jd_keywords) > 0:
        keyword_score = len(matched) / len(jd_keywords) * 100
    else:
        keyword_score = 50  # Default if no keywords extracted

    # 2. Format Checks (20% weight)
    format_checks = {
        "has_email": bool(re.search(r'[\w\.-]+@[\w\.-]+\.\w+', resume_text)),
        "has_phone": bool(re.search(r'[\+]?[\d\s\-\(\)]{10,}', resume_text)),
        "has_education": any(
            w in resume_text.lower()
            for w in ['university', 'bachelor', 'master', 'b.s.', 'b.a.',
                       'm.s.', 'm.a.', 'ph.d', 'college', 'degree', 'diploma']
        ),
        "has_experience_section": any(
            w in resume_text.lower()
            for w in ['experience', 'employment', 'work history', 'internship']
        ),
        "has_skills_section": any(
            w in resume_text.lower()
            for w in ['skills', 'technical skills', 'technologies', 'proficiencies']
        ),
        "reasonable_length": 200 < len(resume_text.split()) < 1200,
        "has_links": bool(re.search(r'https?://|linkedin\.com|github\.com', resume_text.lower())),
    }

    format_passed = sum(1 for v in format_checks.values() if v)
    format_score = format_passed / len(format_checks) * 100

    # 3. Action Verbs (20% weight)
    resume_lower = resume_text.lower()
    verbs_found = [v for v in ACTION_VERBS if v in resume_lower]
    verb_count = len(verbs_found)
    verb_score = min(verb_count / 6 * 100, 100)

    # 4. Quantification / Metrics (20% weight)
    # Look for numbers with context (percentages, multipliers, dollar amounts, counts)
    quant_patterns = [
        r'\d+\s*%',           # percentages: 50%, 30 %
        r'\d+x',              # multipliers: 3x, 10x
        r'\$[\d,]+',          # dollar amounts: $1,000
        r'\d+\s*\+',          # counts: 100+, 50 +
        r'\d+\s*users',       # user counts
        r'\d+\s*projects',    # project counts
        r'\d+\s*teams?',      # team size
        r'(?:reduced|improved|increased|decreased|grew|saved).*?\d+',  # metric with verb
    ]

    quant_matches = 0
    for pattern in quant_patterns:
        quant_matches += len(re.findall(pattern, resume_lower))

    quant_score = min(quant_matches / 4 * 100, 100)

    # Calculate weighted total
    total = (
        keyword_score * 0.40 +
        format_score * 0.20 +
        verb_score * 0.20 +
        quant_score * 0.20
    )

    return {
        "total_score": round(total),
        "keyword_score": round(keyword_score),
        "format_score": round(format_score),
        "verb_score": round(verb_score),
        "quantification_score": round(quant_score),
        "matched_keywords": matched[:30],
        "missing_keywords": missing[:20],
        "format_checks": format_checks,
        "action_verbs_found": verbs_found,
        "quantification_count": quant_matches,
        "jd_keyword_count": len(jd_keywords),
        "resume_keyword_count": len(resume_keywords),
    }


def extract_keywords(text: str) -> Set[str]:
    """
    Extract meaningful keywords from text.
    Includes single words and important bigrams.

    Args:
        text: Input text to extract keywords from

    Returns:
        Set of lowercase keyword strings
    """
    if not text:
        return set()

    text_lower = text.lower()

    # Extract single words (including tech terms with +, #, .)
    words = re.findall(r'[a-z][a-z0-9+#.]*[a-z0-9+#]|[a-z]', text_lower)

    # Filter out stop words and very short words
    single_keywords = set()
    for w in words:
        if w not in STOP_WORDS and len(w) > 2:
            single_keywords.add(w)

    # Extract important bigrams (two-word phrases)
    word_list = text_lower.split()
    bigrams = set()
    for i in range(len(word_list) - 1):
        w1 = re.sub(r'[^a-z0-9+#.]', '', word_list[i])
        w2 = re.sub(r'[^a-z0-9+#.]', '', word_list[i + 1])
        if (w1 and w2 and
                w1 not in STOP_WORDS and
                w2 not in STOP_WORDS and
                len(w1) > 2 and len(w2) > 2):
            bigrams.add("{} {}".format(w1, w2))

    # Common tech terms to always capture if present
    tech_terms = [
        'machine learning', 'deep learning', 'natural language processing',
        'computer vision', 'data science', 'data engineering',
        'full stack', 'front end', 'back end', 'cloud computing',
        'ci/cd', 'rest api', 'graphql api', 'unit testing',
        'agile', 'scrum', 'version control', 'object oriented',
        'data structures', 'algorithms', 'system design',
        'react.js', 'node.js', 'vue.js', 'next.js', 'express.js',
    ]

    for term in tech_terms:
        if term in text_lower:
            single_keywords.add(term)

    return single_keywords | bigrams


def get_score_summary(score_result: Dict) -> str:
    """
    Generate a human-readable summary of the ATS score.

    Args:
        score_result: Dict from score_ats()

    Returns:
        Formatted string summary
    """
    total = score_result.get("total_score", 0)

    if total >= 80:
        verdict = "STRONG MATCH - Likely to pass ATS screening"
        emoji = "GREEN"
    elif total >= 60:
        verdict = "GOOD MATCH - May pass with some improvements"
        emoji = "YELLOW"
    elif total >= 40:
        verdict = "MODERATE - Needs optimization to pass ATS"
        emoji = "ORANGE"
    else:
        verdict = "WEAK - Significant optimization needed"
        emoji = "RED"

    summary = """ATS Score: {}/100 [{}]
Keyword Match: {}/100
Format Score: {}/100
Action Verbs: {}/100
Quantification: {}/100
Verdict: {}
Keywords Matched: {}
Keywords Missing: {}""".format(
        total, emoji,
        score_result.get("keyword_score", 0),
        score_result.get("format_score", 0),
        score_result.get("verb_score", 0),
        score_result.get("quantification_score", 0),
        verdict,
        len(score_result.get("matched_keywords", [])),
        len(score_result.get("missing_keywords", [])),
    )

    return summary
