"""
Tavily API wrapper for AutoIntern.
Handles internship search and company research.
All search calls go through this module.
"""

from __future__ import annotations

from typing import List, Dict
from tavily import TavilyClient
from config import TAVILY_API_KEY


def _get_client() -> TavilyClient:
    """Get Tavily client instance."""
    if not TAVILY_API_KEY:
        raise ValueError("TAVILY_API_KEY is not set in .env")
    return TavilyClient(api_key=TAVILY_API_KEY)


def _extract_domain(url: str) -> str:
    """Extract clean domain from URL."""
    try:
        from urllib.parse import urlparse
        return urlparse(url).netloc.replace("www.", "")
    except Exception:
        return url


def search_internships(
    role: str,
    location: str = "",
    additional_keywords: str = "",
) -> List[Dict]:
    """
    Search for internships using Tavily.

    Args:
        role: Target role (e.g., "software engineer")
        location: Optional location filter
        additional_keywords: Extra search terms

    Returns:
        List of deduplicated search results
    """
    query = "{} internship 2025".format(role)
    if location:
        query += " {}".format(location)
    if additional_keywords:
        query += " {}".format(additional_keywords)

    try:
        client = _get_client()
        print("[Tavily] Searching: {}".format(query))

        results = client.search(
            query=query,
            search_depth="advanced",
            max_results=10,
            include_answer=False,
        )

        raw_results = results.get("results", [])

        # Deduplicate by URL
        seen_urls = set()
        unique_results = []
        for r in raw_results:
            url = r.get("url", "")
            if url and url not in seen_urls:
                seen_urls.add(url)
                unique_results.append({
                    "title": r.get("title", "Unknown Position"),
                    "url": url,
                    "content": r.get("content", "No description available."),
                    "source": _extract_domain(url),
                })

        print("[Tavily] Found {} unique results".format(len(unique_results)))
        return unique_results

    except Exception as e:
        print("[Tavily] Search failed: {}".format(str(e)))
        return []


def search_company_info(company: str) -> List[Dict]:
    """
    Research a specific company for interview preparation.

    Args:
        company: Company name to research

    Returns:
        List of search results about the company
    """
    queries = [
        "{} company culture values mission 2024".format(company),
        "{} recent news 2024 2025".format(company),
        "{} internship interview process tips".format(company),
    ]

    all_results = []
    client = _get_client()

    for q in queries:
        try:
            print("[Tavily] Researching: {}".format(q))
            results = client.search(query=q, max_results=3)
            for r in results.get("results", []):
                all_results.append({
                    "title": r.get("title", ""),
                    "url": r.get("url", ""),
                    "content": r.get("content", ""),
                    "source": _extract_domain(r.get("url", "")),
                    "query": q,
                })
        except Exception as e:
            print("[Tavily] Research query failed: {}".format(str(e)))
            continue

    print("[Tavily] Total research results: {}".format(len(all_results)))
    return all_results


def test_tavily_connection() -> Dict:
    """Test that Tavily API is working."""
    print("[Tavily] Testing connection...")
    try:
        client = _get_client()
        results = client.search(
            query="software engineering internship 2025",
            max_results=2,
        )
        count = len(results.get("results", []))
        print("[Tavily] Connection test PASSED ({} results)".format(count))
        return {"connected": True, "results_count": count}
    except Exception as e:
        print("[Tavily] Connection test FAILED: {}".format(str(e)))
        return {"connected": False, "error": str(e)}
