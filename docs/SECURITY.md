# Security, secrets, and operational notes

## Secrets handling

- `ARCGIS_USERNAME`, `ARCGIS_PASSWORD`, `ARCGIS_TOKEN`, and `GEMINI_API_KEY` are **server-side only**. They must never be prefixed with `NEXT_PUBLIC_`.
- `.env.local` is gitignored. Only `.env.example` with placeholders is committed.
- Tokens are generated at runtime and held in memory for a short time; they are never logged.
- Verification and logging scripts print URLs and counts only; they must not print tokens or credentials.
- Do not commit `data/published-service.json` if it later contains internal URLs you consider sensitive; it currently contains only service URLs and IDs. If your environment policy forbids it, add that file to `.gitignore`.

## Data exposure

- Chat requests are limited to `message` + validated filter objects and are capped in size.
- Map actions are validated with a strict allowlist (`validateActions`). Unknown actions are rejected.
- All ArcGIS SQL clauses are built from validated filters only (`buildWhereClause`). User text is escaped for SQL string literals.
- The Gemini model is instructed not to answer from general knowledge and to produce structured intent JSON only.

## Authentication and authorization

- No ArcGIS credentials are stored in the codebase. Publishing requires operator-supplied credentials and authorization.
- Publishing scripts verify the authenticated user role where available and refuse to operate if a demo item with the same name already exists.
- The app queries the published service. If it is shared publicly, no token is required; if it is private, a server-side token is obtained from the configured Portal.

## Failure handling

- Map and chat surfaces show non-sensitive error messages and never expose stack traces to users.
- Empty query results return empty charts with explanatory text, not fabricated numbers.
- Invalid filters return `400` from API routes.
- Gemini failures (missing key, network errors, invalid JSON) return a safe message to the UI and log details only in server console output (no secrets in responses).

## Assumptions

- The local ArcGIS Enterprise runs with a self-signed certificate; use `ARCGIS_TLS_REJECT_UNAUTHORIZED=false` only for that local demo.
- This is a single-layer, single-application demo; there is no multi-tenant security model.
