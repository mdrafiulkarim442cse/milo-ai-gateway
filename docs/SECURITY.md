# Security

- Provider credentials are backend environment variables only.
- MILO API keys: shown once, HMAC-SHA256 hashed at rest, revocable, optional
  expiry, model allow-list, and per-key rate limit.
- Passwords: PBKDF2-HMAC-SHA256, 600k iterations, random salt.
- Sessions: signed JWT, HTTP-only cookie, token-version revocation on logout.
- CORS is restricted to configured origins.
- Request bodies are size-limited; validation errors use protocol formats.
- Logs exclude prompts, bodies, API keys, and provider credentials.
- SQL access goes through SQLAlchemy parameterisation.
- Admin endpoints require the `admin` role.
- NVIDIA errors are mapped without leaking provider credentials.
- No account/key rotation to bypass provider quotas.

Before a public launch, add email verification, password reset, audit logs,
Redis-backed rate limiting, abuse detection, backups, and a privacy/terms
review for your jurisdiction and provider licences.
