# Social login (Google, Facebook, Instagram, X)

MILO supports sign-up/login with Google, Facebook, Instagram, and X using the
OAuth 2.0 authorization-code flow on the backend. A provider button is enabled
only when that provider's credentials are configured on the backend; otherwise
the button is shown disabled and the backend start endpoint returns
`503 oauth_provider_not_configured`. Nothing is faked.

## How it works

- `GET /api/auth/oauth/providers` → which providers are configured.
- `GET /api/auth/oauth/{provider}/start` → 302 to the provider's consent page
  with a signed, short-lived `state` JWT (CSRF protection). PKCE (S256) is
  used for Google and X (X requires it).
- `GET /api/auth/oauth/{provider}/callback` → exchanges the code, reads the
  profile, finds or creates the MILO user, sets the `milo_access_token`
  cookie, and redirects to `{FRONTEND_URL}/dashboard`. Failures redirect to
  `{FRONTEND_URL}/login?error=...`.
- Account linking: a user is matched first by stored provider identity
  (`oauth_provider` + `oauth_subject`), then by verified email, so signing in
  with Google using the same email as a password account links to that
  account. Providers that do not supply an email (Instagram; X without the
  email scope) get a placeholder email like
  `instagram_<id>@oauth.milo.local` and are matched by provider identity.
- New OAuth users get a random unusable password hash (they sign in via the
  provider). The first-user-admin / bootstrap-admin rules match email
  registration.
- Provider access tokens are used once to read the profile and discarded.

## Environment variables (backend)

Set these on the backend host (Vercel project `milo-ai-gateway-api`). All are
optional; configure only the providers you want enabled.

```bash
FRONTEND_URL=https://milo-ai-gateway-three.vercel.app
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
FACEBOOK_CLIENT_ID=
FACEBOOK_CLIENT_SECRET=
INSTAGRAM_CLIENT_ID=
INSTAGRAM_CLIENT_SECRET=
X_CLIENT_ID=
X_CLIENT_SECRET=
```

After changing env vars, redeploy the backend.

## Redirect URIs to register

Register exactly these callback URLs in each provider app (production):

```
https://milo-ai-gateway-api.vercel.app/api/auth/oauth/google/callback
https://milo-ai-gateway-api.vercel.app/api/auth/oauth/facebook/callback
https://milo-ai-gateway-api.vercel.app/api/auth/oauth/instagram/callback
https://milo-ai-gateway-api.vercel.app/api/auth/oauth/x/callback
```

For local development, also register
`http://localhost:8000/api/auth/oauth/{provider}/callback` where the provider
allows localhost (Google and X do; Meta requires HTTPS except for localhost
test users).

## Creating each provider app

### Google
1. Google Cloud Console → APIs & Services → Credentials.
2. Configure the OAuth consent screen (External, app name, support email).
3. Create Credentials → OAuth client ID → Web application.
4. Add the Google redirect URI above. Copy the client ID/secret into
   `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
5. Scopes used: `openid email profile` (non-sensitive, no verification
   review needed for basic sign-in).

### Facebook
1. developers.facebook.com → My Apps → Create App (type: Consumer / "Allow
   people to log in with Facebook").
2. Add the **Facebook Login** product; under its Settings add the Facebook
   redirect URI above as a Valid OAuth Redirect URI.
3. App ID/secret → `FACEBOOK_CLIENT_ID` / `FACEBOOK_CLIENT_SECRET`.
4. Scopes used: `email,public_profile`. The `email` permission needs App
   Review before the app can go Live for the public; until then only app
   roles/test users can sign in.

### Instagram
Instagram login needs a **Meta app** (same developer account as Facebook):
1. developers.facebook.com → Create App → add the **Instagram** product
   ("API setup with Instagram login").
2. In the Instagram product settings, add the Instagram redirect URI above.
3. Instagram app ID/secret → `INSTAGRAM_CLIENT_ID` / `INSTAGRAM_CLIENT_SECRET`.
4. Scope used: `instagram_business_basic`. Instagram Login does **not**
   provide an email address, so Instagram users are matched by their
   Instagram user id. Advanced access / App Review is required before the
   public can sign in; testers can be added in the app dashboard first.

### X (Twitter)
1. developer.x.com → your Project/App → User authentication settings → Set up.
2. App permissions: Read. Type of App: Web App.
3. Callback URI: the X redirect URI above. Website URL: the frontend URL.
4. OAuth 2.0 Client ID/Secret → `X_CLIENT_ID` / `X_CLIENT_SECRET`.
5. Scopes used: `tweet.read users.read users.email` (PKCE is mandatory on X;
   the backend handles it). `confirmed_email` is returned only when the
   email scope is granted.

## Database migration note

Social login adds two nullable columns to `users`: `oauth_provider` and
`oauth_subject` (unique together). Fresh databases get them via
`create_all` on startup. **Existing databases (including the deployed Neon
database) need a migration** before OAuth sign-in works, e.g. with Alembic:

```bash
cd backend
alembic revision -m "add oauth identity to users"
# in the migration: op.add_column("users", sa.Column("oauth_provider", sa.String(32), nullable=True))
#                   op.add_column("users", sa.Column("oauth_subject", sa.String(200), nullable=True))
#                   op.create_unique_constraint("uq_user_oauth_identity", "users", ["oauth_provider", "oauth_subject"])
alembic upgrade head
```

Or run the equivalent `ALTER TABLE` statements directly on the database.

