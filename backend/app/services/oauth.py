"""Social-login OAuth 2.0 authorization-code flows.

Providers: Google, Facebook, Instagram (Meta), X. Each provider is enabled
only when its ``{PROVIDER}_CLIENT_ID`` / ``{PROVIDER}_CLIENT_SECRET`` env vars
are set; unconfigured providers fail with a clear error, never a fake login.

Security notes:
- ``state`` is a short-lived JWT signed with the server secret, binding the
  callback to the provider that started the flow (CSRF protection).
- PKCE (S256) is used where the provider supports/requires it (Google, X).
- Provider access tokens are used once to read the profile and discarded;
  they are never stored or logged.
"""
import base64
import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import jwt

from ..config import get_settings
from ..errors import GatewayError

settings = get_settings()

STATE_TTL_MINUTES = 10


@dataclass(frozen=True)
class ProviderSpec:
    slug: str
    label: str
    authorize_url: str
    token_url: str
    userinfo_url: str
    scope: str
    use_pkce: bool = False
    token_auth_basic: bool = False  # X requires HTTP Basic client auth


PROVIDERS: dict[str, ProviderSpec] = {
    "google": ProviderSpec(
        slug="google",
        label="Google",
        authorize_url="https://accounts.google.com/o/oauth2/v2/auth",
        token_url="https://oauth2.googleapis.com/token",
        userinfo_url="https://openidconnect.googleapis.com/v1/userinfo",
        scope="openid email profile",
        use_pkce=True,
    ),
    "facebook": ProviderSpec(
        slug="facebook",
        label="Facebook",
        authorize_url="https://www.facebook.com/v21.0/dialog/oauth",
        token_url="https://graph.facebook.com/v21.0/oauth/access_token",
        userinfo_url="https://graph.facebook.com/v21.0/me",
        scope="email,public_profile",
    ),
    "instagram": ProviderSpec(
        slug="instagram",
        label="Instagram",
        authorize_url="https://api.instagram.com/oauth/authorize",
        token_url="https://api.instagram.com/oauth/access_token",
        userinfo_url="https://graph.instagram.com/v21.0/me",
        # Instagram API with Instagram Login (needs a Meta app with the
        # Instagram product configured). This scope does not include email.
        scope="instagram_business_basic",
    ),
    "x": ProviderSpec(
        slug="x",
        label="X",
        authorize_url="https://x.com/i/oauth2/authorize",
        token_url="https://api.twitter.com/2/oauth2/token",
        userinfo_url="https://api.twitter.com/2/users/me",
        scope="tweet.read users.read users.email",
        use_pkce=True,
        token_auth_basic=True,
    ),
}


@dataclass
class OAuthProfile:
    provider: str
    subject: str
    email: str | None
    email_verified: bool
    full_name: str | None


def get_spec(provider: str) -> ProviderSpec:
    spec = PROVIDERS.get(provider)
    if spec is None:
        raise GatewayError(404, "oauth_provider_unknown", f"Unknown login provider: {provider}")
    return spec


def configured_providers() -> dict[str, bool]:
    return {slug: settings.oauth_credentials(slug) is not None for slug in PROVIDERS}


def _require_credentials(spec: ProviderSpec) -> tuple[str, str]:
    credentials = settings.oauth_credentials(spec.slug)
    if credentials is None:
        raise GatewayError(
            503,
            "oauth_provider_not_configured",
            f"{spec.label} login is not configured on this server yet. "
            f"Set {spec.slug.upper()}_CLIENT_ID and {spec.slug.upper()}_CLIENT_SECRET.",
            "api_error",
        )
    return credentials


def _make_state(spec: ProviderSpec, code_verifier: str | None) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "provider": spec.slug,
        "nonce": secrets.token_urlsafe(16),
        "iat": now,
        "exp": now + timedelta(minutes=STATE_TTL_MINUTES),
    }
    if code_verifier:
        payload["code_verifier"] = code_verifier
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def verify_state(spec: ProviderSpec, state: str | None) -> dict:
    if not state:
        raise GatewayError(400, "oauth_state_missing", "Missing OAuth state. Please try signing in again.")
    try:
        payload = jwt.decode(state, settings.secret_key, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise GatewayError(400, "oauth_state_invalid", "Invalid or expired OAuth state. Please try signing in again.")
    if payload.get("provider") != spec.slug:
        raise GatewayError(400, "oauth_state_mismatch", "OAuth state does not match this provider.")
    return payload


def build_authorize_url(spec: ProviderSpec, redirect_uri: str) -> str:
    client_id, _ = _require_credentials(spec)
    code_verifier = secrets.token_urlsafe(64) if spec.use_pkce else None
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": spec.scope,
        "state": _make_state(spec, code_verifier),
    }
    if spec.slug == "google":
        params["access_type"] = "online"
        params["prompt"] = "select_account"
    if code_verifier:
        challenge = base64.urlsafe_b64encode(
            hashlib.sha256(code_verifier.encode()).digest()
        ).rstrip(b"=").decode()
        params["code_challenge"] = challenge
        params["code_challenge_method"] = "S256"
    return f"{spec.authorize_url}?{urlencode(params)}"


async def _exchange_code(
    spec: ProviderSpec,
    code: str,
    redirect_uri: str,
    code_verifier: str | None,
    transport: httpx.AsyncBaseTransport | None,
) -> dict:
    client_id, client_secret = _require_credentials(spec)
    data = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
    }
    auth = None
    if spec.token_auth_basic:
        auth = httpx.BasicAuth(client_id, client_secret)
        data["client_id"] = client_id
    else:
        data["client_id"] = client_id
        data["client_secret"] = client_secret
    if code_verifier:
        data["code_verifier"] = code_verifier
    async with httpx.AsyncClient(timeout=20, transport=transport) as client:
        response = await client.post(spec.token_url, data=data, auth=auth)
    if response.status_code != 200:
        raise GatewayError(
            502,
            "oauth_token_exchange_failed",
            f"{spec.label} rejected the sign-in code. Please try again.",
            "api_error",
        )
    payload = response.json()
    if not payload.get("access_token"):
        raise GatewayError(502, "oauth_token_missing", f"{spec.label} did not return an access token.", "api_error")
    return payload


async def _fetch_profile(
    spec: ProviderSpec,
    access_token: str,
    token_payload: dict,
    transport: httpx.AsyncBaseTransport | None,
) -> OAuthProfile:
    params: dict[str, str] = {}
    if spec.slug == "facebook":
        params["fields"] = "id,name,email"
    elif spec.slug == "instagram":
        params["fields"] = "id,username,name"
    elif spec.slug == "x":
        params["user.fields"] = "confirmed_email,name,username"
    async with httpx.AsyncClient(timeout=20, transport=transport) as client:
        response = await client.get(
            spec.userinfo_url,
            params=params,
            headers={"Authorization": f"Bearer {access_token}"},
        )
    if response.status_code != 200:
        raise GatewayError(
            502,
            "oauth_profile_failed",
            f"Could not read your {spec.label} profile. Please try again.",
            "api_error",
        )
    data = response.json()
    return _normalize_profile(spec, data, token_payload)


def _normalize_profile(spec: ProviderSpec, data: dict, token_payload: dict) -> OAuthProfile:
    if spec.slug == "google":
        return OAuthProfile(
            provider=spec.slug,
            subject=str(data["sub"]),
            email=(data.get("email") or "").lower() or None,
            email_verified=bool(data.get("email_verified")),
            full_name=data.get("name"),
        )
    if spec.slug == "facebook":
        # Meta returns the account's confirmed email when the email
        # permission is granted; there is no separate verified flag.
        return OAuthProfile(
            provider=spec.slug,
            subject=str(data["id"]),
            email=(data.get("email") or "").lower() or None,
            email_verified=bool(data.get("email")),
            full_name=data.get("name"),
        )
    if spec.slug == "instagram":
        subject = str(data.get("id") or token_payload.get("user_id") or "")
        if not subject:
            raise GatewayError(502, "oauth_profile_failed", "Instagram did not return a user id.", "api_error")
        return OAuthProfile(
            provider=spec.slug,
            subject=subject,
            email=None,  # Instagram Login does not provide email.
            email_verified=False,
            full_name=data.get("name") or data.get("username"),
        )
    # X wraps the profile in {"data": {...}}; confirmed_email is only
    # present when the users.email scope was granted.
    user = data.get("data") or {}
    email = (user.get("confirmed_email") or "").lower() or None
    return OAuthProfile(
        provider=spec.slug,
        subject=str(user["id"]),
        email=email,
        email_verified=bool(email),
        full_name=user.get("name") or user.get("username"),
    )


async def complete_flow(
    spec: ProviderSpec,
    code: str,
    state: str | None,
    redirect_uri: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> OAuthProfile:
    state_payload = verify_state(spec, state)
    token_payload = await _exchange_code(
        spec, code, redirect_uri, state_payload.get("code_verifier"), transport
    )
    return await _fetch_profile(spec, token_payload["access_token"], token_payload, transport)
