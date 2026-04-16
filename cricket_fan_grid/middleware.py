"""
Custom middleware for Cricket Fan-Grid.
"""

import time
from collections import defaultdict
from django.conf import settings


class RateLimitMiddleware:
    """
    Simple in-memory rate limiting middleware.
    Limits requests per IP address to prevent abuse.
    """

    def __init__(self, get_response):
        self.get_response = get_response
        # Rate limit: requests per minute
        self.max_requests = getattr(settings, "RATE_LIMIT_MAX_REQUESTS", 60)
        self.window_seconds = getattr(settings, "RATE_LIMIT_WINDOW", 60)
        self._requests = defaultdict(list)

    def __call__(self, request):
        # Get client IP
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            ip = x_forwarded_for.split(",")[0].strip()
        else:
            ip = request.META.get("REMOTE_ADDR", "unknown")

        # Check rate limit
        now = time.time()
        self._cleanup_old_requests(ip, now)

        if len(self._requests[ip]) >= self.max_requests:
            from django.http import HttpResponseForbidden

            return HttpResponseForbidden(
                "Rate limit exceeded. Please try again later.",
                content_type="text/plain",
            )

        # Record this request
        self._requests[ip].append(now)

        response = self.get_response(request)
        return response

    def _cleanup_old_requests(self, ip, now):
        """Remove requests older than the time window."""
        cutoff = now - self.window_seconds
        self._requests[ip] = [t for t in self._requests[ip] if t > cutoff]
