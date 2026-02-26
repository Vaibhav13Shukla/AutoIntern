"""
Per-user rate limiting middleware for AutoIntern.
Uses in-memory tracking with sliding window.
Limits requests per user per minute.
"""

from __future__ import annotations

import time
from typing import Dict, List, Optional
from collections import defaultdict

from fastapi import Request, HTTPException, status
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from config import RATE_LIMIT_PER_MINUTE


class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    Middleware that enforces per-user rate limiting.

    - Authenticated users: tracked by user_id from JWT
    - Unauthenticated users: tracked by IP address
    - Sliding window of 60 seconds
    - Configurable limit via RATE_LIMIT_PER_MINUTE
    """

    def __init__(self, app, max_requests: Optional[int] = None):
        super().__init__(app)
        self.max_requests = max_requests or RATE_LIMIT_PER_MINUTE
        # Dict of identifier -> list of timestamps
        self._requests = defaultdict(list)  # type: Dict[str, List[float]]
        # Cleanup counter
        self._cleanup_counter = 0

    async def dispatch(self, request: Request, call_next):
        """Process each request and enforce rate limits."""

        # Skip rate limiting for health checks and docs
        skip_paths = ["/", "/health", "/docs", "/openapi.json", "/redoc"]
        if request.url.path in skip_paths:
            return await call_next(request)

        # Identify the requester
        identifier = self._get_identifier(request)

        # Check rate limit
        now = time.time()
        window_start = now - 60.0

        # Get request timestamps within the window
        timestamps = self._requests[identifier]
        # Remove old timestamps outside the window
        timestamps = [t for t in timestamps if t > window_start]
        self._requests[identifier] = timestamps

        # Check if over limit
        if len(timestamps) >= self.max_requests:
            oldest = timestamps[0] if timestamps else now
            retry_after = int(oldest + 60 - now) + 1

            print("[RateLimit] User {} exceeded limit ({}/{} per minute)".format(
                identifier[:20], len(timestamps), self.max_requests
            ))

            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Rate limit exceeded. Maximum {} requests per minute.".format(self.max_requests),
                    "retry_after_seconds": retry_after,
                },
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(self.max_requests),
                    "X-RateLimit-Remaining": "0",
                },
            )

        # Record this request
        timestamps.append(now)
        self._requests[identifier] = timestamps

        remaining = self.max_requests - len(timestamps)

        # Process the request
        response = await call_next(request)

        # Add rate limit headers to response
        response.headers["X-RateLimit-Limit"] = str(self.max_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)

        # Periodic cleanup of old entries
        self._cleanup_counter += 1
        if self._cleanup_counter >= 100:
            self._cleanup_old_entries()
            self._cleanup_counter = 0

        return response

    def _get_identifier(self, request: Request) -> str:
        """
        Extract user identifier from request.
        Uses JWT user_id if authenticated, otherwise IP address.
        """
        # Try to get user_id from Authorization header
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
            try:
                # Import here to avoid circular imports
                from auth.jwt_handler import verify_access_token
                payload = verify_access_token(token)
                if payload and payload.get("user_id"):
                    return "user:{}".format(payload["user_id"])
            except Exception:
                pass

        # Fallback to IP address
        client_ip = request.client.host if request.client else "unknown"
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            client_ip = forwarded.split(",")[0].strip()

        return "ip:{}".format(client_ip)

    def _cleanup_old_entries(self):
        """Remove entries older than 2 minutes to prevent memory leak."""
        cutoff = time.time() - 120.0
        keys_to_remove = []

        for key, timestamps in self._requests.items():
            fresh = [t for t in timestamps if t > cutoff]
            if not fresh:
                keys_to_remove.append(key)
            else:
                self._requests[key] = fresh

        for key in keys_to_remove:
            del self._requests[key]

        if keys_to_remove:
            print("[RateLimit] Cleaned up {} stale entries".format(len(keys_to_remove)))
