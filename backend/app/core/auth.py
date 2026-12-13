"""Shared-token authentication for the API.

- If ``API_TOKEN`` is set, every request except ``/health``, CORS preflight and
  the public figure images must send ``Authorization: Bearer <API_TOKEN>``.
- If ``API_TOKEN`` is not set, only clients connecting from a loopback address
  (local development) are served; everyone else gets 503. This keeps a public
  deployment closed when the variable is forgotten.

Note: uvicorn only rewrites the client address from X-Forwarded-For when the
proxy is in FORWARDED_ALLOW_IPS (default 127.0.0.1). Do not set it to "*" on a
public host, or the loopback rule could be spoofed.
"""

from __future__ import annotations

import hmac

from fastapi import Request
from fastapi.responses import JSONResponse

from app.config import settings

PUBLIC_PATHS = {"/health"}


def _is_public(request: Request) -> bool:
    if request.method == "OPTIONS":
        return True
    path = request.url.path
    if path in PUBLIC_PATHS:
        return True
    prefix = settings.figure_url_prefix.rstrip("/") + "/"
    return path.startswith(prefix)


def _bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization", "")
    scheme, _, value = header.partition(" ")
    if scheme.lower() != "bearer" or not value:
        return None
    return value.strip()


def _is_local_client(request: Request) -> bool:
    host = request.client.host if request.client else ""
    return host in settings.local_client_host_list


def check_request(request: Request) -> JSONResponse | None:
    """Return an error response if the request is not allowed, else None."""
    if _is_public(request):
        return None

    expected = settings.api_token.strip()
    if not expected:
        if _is_local_client(request):
            return None
        return JSONResponse(
            {"detail": "API_TOKEN is not configured on the server."},
            status_code=503,
        )

    supplied = _bearer_token(request)
    if supplied is None or not hmac.compare_digest(supplied.encode(), expected.encode()):
        return JSONResponse(
            {"detail": "Missing or invalid API token."},
            status_code=401,
            headers={"WWW-Authenticate": "Bearer"},
        )
    return None
