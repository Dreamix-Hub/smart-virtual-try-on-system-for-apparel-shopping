"""Google sign-in (OpenID Connect, authorization-code flow with PKCE).

The browser is sent to Google with a one-time `state`, `nonce` and PKCE challenge; Google
sends it back to our callback with a code, which we exchange for an ID token server-to-server.

The ID token's signature is not checked: it comes straight from Google's token endpoint over
HTTPS, in exchange for our client secret, which OpenID Connect Core 3.1.3.7 allows and
Google's docs recommend for this flow. Its claims (issuer, audience, expiry, nonce) are checked.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import json
import secrets
import time
from dataclasses import dataclass
from functools import lru_cache
from typing import Protocol
from urllib.parse import urlencode

import httpx

from config import settings

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
ISSUERS = {"https://accounts.google.com", "accounts.google.com"}
CLOCK_SKEW_SECONDS = 60


class GoogleAuthError(Exception):
    """The code exchange failed or the ID token is not acceptable."""


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str
    email_verified: bool
    name: str | None


@dataclass(frozen=True)
class AuthRequest:
    """What we remember between /start and /callback (kept in a short-lived cookie)."""

    state: str
    nonce: str
    code_verifier: str
    next_path: str

    def encode(self) -> str:
        raw = json.dumps([self.state, self.nonce, self.code_verifier, self.next_path]).encode()
        return base64.urlsafe_b64encode(raw).decode()

    @classmethod
    def decode(cls, value: str | None) -> AuthRequest | None:
        if not value:
            return None
        try:
            state, nonce, verifier, next_path = json.loads(base64.urlsafe_b64decode(value.encode()))
        except (ValueError, TypeError, binascii.Error):
            return None
        if not all(isinstance(v, str) for v in (state, nonce, verifier, next_path)):
            return None
        return cls(state, nonce, verifier, next_path)

    @classmethod
    def new(cls, next_path: str) -> AuthRequest:
        return cls(
            state=secrets.token_urlsafe(32),
            nonce=secrets.token_urlsafe(32),
            code_verifier=secrets.token_urlsafe(64),
            next_path=next_path,
        )


def code_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode()).digest()
    return base64.urlsafe_b64encode(digest).decode().rstrip("=")


def redirect_uri() -> str:
    return f"{settings.frontend_url.rstrip('/')}/api/auth/google/callback"


def is_configured() -> bool:
    return bool(settings.google_client_id and settings.google_client_secret)


class GoogleOAuth(Protocol):
    def authorize_url(self, request: AuthRequest) -> str: ...

    async def identify(self, code: str, request: AuthRequest) -> GoogleIdentity: ...


def _b64_json(segment: str) -> dict:
    padded = segment + "=" * (-len(segment) % 4)
    return json.loads(base64.urlsafe_b64decode(padded.encode()))


def identity_from_id_token(id_token: str, *, client_id: str, nonce: str, now: float | None = None) -> GoogleIdentity:
    """Check the ID token's claims and return who signed in. Raises GoogleAuthError."""
    try:
        _, payload, _ = id_token.split(".")
        claims = _b64_json(payload)
    except (ValueError, binascii.Error):
        raise GoogleAuthError("malformed id_token")

    now = time.time() if now is None else now
    audience = claims.get("aud")
    audiences = audience if isinstance(audience, list) else [audience]
    if claims.get("iss") not in ISSUERS:
        raise GoogleAuthError("wrong issuer")
    if client_id not in audiences:
        raise GoogleAuthError("wrong audience")
    if not isinstance(claims.get("exp"), (int, float)) or claims["exp"] + CLOCK_SKEW_SECONDS < now:
        raise GoogleAuthError("expired id_token")
    if not secrets.compare_digest(str(claims.get("nonce", "")), nonce):
        raise GoogleAuthError("nonce mismatch")
    if not claims.get("sub") or not claims.get("email"):
        raise GoogleAuthError("id_token without sub or email")

    verified = claims.get("email_verified")
    return GoogleIdentity(
        sub=str(claims["sub"]),
        email=str(claims["email"]),
        email_verified=verified is True or verified == "true",
        name=(str(claims["name"]).strip()[:120] or None) if claims.get("name") else None,
    )


class HttpGoogleOAuth:
    """Talks to Google for real."""

    def authorize_url(self, request: AuthRequest) -> str:
        params = {
            "client_id": settings.google_client_id,
            "redirect_uri": redirect_uri(),
            "response_type": "code",
            "scope": "openid email profile",
            "state": request.state,
            "nonce": request.nonce,
            "code_challenge": code_challenge(request.code_verifier),
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }
        return f"{AUTHORIZE_URL}?{urlencode(params)}"

    async def identify(self, code: str, request: AuthRequest) -> GoogleIdentity:
        assert settings.google_client_id and settings.google_client_secret
        data = {
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret.get_secret_value(),
            "redirect_uri": redirect_uri(),
            "grant_type": "authorization_code",
            "code_verifier": request.code_verifier,
        }
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.post(TOKEN_URL, data=data)
        except httpx.HTTPError as exc:
            raise GoogleAuthError(f"token request failed: {type(exc).__name__}") from exc
        if response.status_code != 200:
            # Google's error body names the problem (e.g. invalid_grant, redirect_uri_mismatch).
            raise GoogleAuthError(f"token endpoint said {response.status_code}: {response.text[:200]}")
        id_token = response.json().get("id_token")
        if not isinstance(id_token, str):
            raise GoogleAuthError("no id_token in token response")
        return identity_from_id_token(id_token, client_id=settings.google_client_id, nonce=request.nonce)


@lru_cache
def get_google_oauth() -> GoogleOAuth:
    """FastAPI dependency (overridden in tests)."""
    return HttpGoogleOAuth()
