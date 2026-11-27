# Full Stack Authentication — Implementation Plan

## Goal and scope
Deliver a small, secure, maintainable authentication application in a public GitHub repository. Required: signup, signin, protected welcome page with the exact English text `Welcome to the application.`, React/TypeScript, NestJS, MongoDB, README and AI.md. Add logout, email ownership verification, focused tests, Swagger, logging and basic CI. Do not add refresh tokens, password reset, social login, Nginx, Loki, Grafana or unnecessary abstractions.

## Stack
- Frontend: React, Vite, TypeScript strict, React Router, React Hook Form, Joi, Axios, React Context, react-i18next, Tailwind CSS and shadcn/ui; Vitest and React Testing Library.
- Backend: NestJS, Mongoose, ioredis, @nestjs/jwt, Argon2id, Joi, @nestjs/throttler with @nest-lab/throttler-storage-redis, Nodemailer, NestJS structured logger, Swagger, Jest and Supertest.
- Infrastructure: MongoDB, Redis, Mailpit (local SMTP only), Docker Compose, GitHub Actions, npm lockfiles per project. Select mutually compatible stable versions and record them.

## Repository and architecture
One repository, independent `backend/` and `frontend/` projects; no workspace framework. Root contains compose.yaml, README.md, AI.md, AGENTS.md, PLAN.md, .gitignore and environment examples as appropriate.

Backend `src/core/`: config, database, redis, mail, constants, filters, guards, middleware, interceptors, helpers, pipes and types only as needed. Central `error-codes.ts` and `collections.ts` with `as const`. `src/features/auth/`: auth.module.ts, auth.controller.ts, auth.service.ts, auth.types.ts, auth.schema.ts (Joi), user.model.ts (Mongoose), auth.service.spec.ts; additional files only for clear responsibilities. Keep all six auth endpoints in this feature. `main.ts` and `app.module.ts` at src root.

Frontend `src/pages/`: thin route entry components; `modules/auth/`: feature components, services, context, hooks, auth.types.ts, auth.schema.ts and tests; `components/`: reusable UI, layouts, password input and language switcher; `services/api.service.ts`: Axios instance; `constants/`: routes and error codes; `types/`: shared API contracts; `routes/`: route configuration, protected/public routes; `i18n/`: English and Arabic resources and initialization; `utilities/` only when needed. No empty directories or speculative abstractions.

## API contracts
All success bodies use `{ data: T }` except 204. All failures use `{ errors: [{ code: ErrorCode, field?: string }] }`. Preserve HTTP status. User response: `{ id: string, name: string, email: string }`. Never expose passwordHash, OTP or JWT in JSON.

| Endpoint | Request | Success |
|---|---|---|
| POST /auth/signup | name, email, password | 201, data: User; send verification OTP |
| POST /auth/verify-email | email, otp (string) | 204 |
| POST /auth/resend-verification | email | 204 generic response for eligible/nonexistent/already verified accounts, subject to rate limits |
| POST /auth/signin | email, password | 200, data: User; Set-Cookie |
| GET /auth/me | cookie | 200, data: User |
| POST /auth/logout | cookie | 204, revoke and clear cookie |

Use 400 validation/OTP errors, 401 invalid credentials or session, 403 unverified account (after correct credentials) or rejected origin, 409 duplicate email, 429 throttling, 500 unexpected errors, 503 unavailable dependencies. A global exception filter maps known exceptions and preserves Nest HTTP status; unknown errors are logged and sanitized. No backend translation. Central error constants include validation, auth, OTP, throttling, unavailable and generic codes; keep only codes actually used. Frontend adds NETWORK_ERROR and handles unknown codes with a translated fallback. Document actual contracts with Swagger.

## Data and validation
Users collection: _id, name, normalized email with unique index, passwordHash (excluded from default selection and responses), isEmailVerified default false, optional otpDigest (excluded from default selection), otpExpiresAt and otpAttempts, timestamps. Never create a TTL index on otpExpiresAt. Handle duplicate-key races. Name trimmed, 3–100 chars; email trimmed/lowercased and valid; password 8–128 chars, at least one letter, one number, one special character; do not trim password. Define matching rules in both Joi schemas, with abortEarly false and unknown fields rejected on backend. Signin checks presence, email and bounded password, not signup complexity. Confirm password frontend only. Keep error codes consistent and test representative rules. Define the letter/special-character semantics explicitly and consistently.

## Authentication and security
- Argon2id password hashing; bounded input sizes; generic invalid email/password response.
- JWT with sub, unique jti (crypto.randomUUID), iat, exp; default lifetime 3600 seconds, configurable. Verify signature, algorithm and expiry; no refresh token.
- HttpOnly host-only cookie, SameSite=Strict, Path=/, Secure on HTTPS deployments; local HTTP explicitly permitted. No localStorage token, js-cookie or Authorization interceptor. Axios withCredentials=true. Cookie max age matches JWT lifetime; clear with matching cookie attributes.
- Redis denylist key `auth:revoked:<jti>` with TTL equal to remaining JWT lifetime. Every protected request checks it after JWT verification. Fail closed with 503 if Redis unavailable; logout must not report success if revocation fails. Revocation affects the current token only. Use Redis persistence and noeviction; document that loss of Redis state can undo revocation before expiry. No cron cleanup.
- Strict CORS allowlist for frontend origin with credentials; check Origin on browser state-changing requests (reject untrusted origins, define missing-origin policy explicitly); Helmet; no auth bypass. Local frontend and API use the same hostname (localhost) on different ports. Production cookie deployment assumes same-site HTTPS origins.
- Redis-backed rate limits: global 100/min/IP; signup 5/10min/IP; signin 5/min/IP plus sensible independent account limit; resend 3/10min/IP and per-account cooldown; verification bounded by attempts and IP limits. Configurable limits, no trust of arbitrary forwarded IP headers. Never log secrets, passwords, cookies, OTPs or raw request bodies.

## Email verification
Signup stores an unverified user and sends a six-digit OTP generated using crypto.randomInt, zero padded, valid 300 seconds. Store only an email-bound HMAC digest with a separate secret, expiry and attempt count in the user document. Limit to five failed attempts per issued OTP. MongoDB conditional single-document updates protect attempt counting and atomically mark the user verified while removing OTP state; a resend replaces the previous code. Keep a 60-second account resend cooldown and three account resends per ten minutes in Redis using native commands, plus IP limits. Initial signup overrides a cooldown created by a missing-account resend. A quota rejection can reserve a cooldown first, extending the wait by up to 60 seconds near the end of its window; this difference was approved by the developer. SMTP failure must leave a recoverable unverified account and clear only the matching issued OTP. Do not add custom Lua, distributed locks, cron jobs, MongoDB transactions or a TTL index on the OTP expiry. Mailpit is local capture, not production delivery. Signin requires a verified account; signup and verification do not auto-login. Never expose OTPs or secrets in responses or logs.

## Frontend behavior
Routes: /signin, /signup, /verify-email, / (protected), wildcard not found. Signup -> verify -> signin -> home. Provide resend timer, clear localized errors, password visibility/checklist, responsive forms, keyboard-accessible controls, Arabic RTL and English LTR, persistent language selection only. Design should be clean and simple, not a design project.
AuthContext stores user in memory; initialize via GET /auth/me. Distinguish loading, authenticated, guest and service failure. Route guards are UX only; backend enforces security. Do not treat network/503 as invalid session. Session-specific 401 codes clear auth state; invalid credentials on signin do not cause global redirects. Axios response interceptor preserves success response and rejects normalized typed errors; never turns failure into success, rewrites status, mutates payload, or translates inside interceptor. Translate codes at render time; field errors shown next to inputs. Services explicitly type request, response and return values.

## Development and deployment
Inspect existing tools/files first. Scaffold NestJS and Vite React TypeScript in independent folders without overwriting existing files or nested git repositories. Check Node/npm/Docker compatibility. During development run only `docker compose up -d mongodb redis mailpit`; run backend `npm run start:dev` and frontend `npm run dev` locally for hot reload. No rebuild for source edits. Full Compose includes all five services and supports `docker compose up --build -d` after environment setup. Use a small static file server with SPA fallback for built React (not Vite dev/preview as production server, no Nginx). Bind infrastructure ports to loopback for local development; use internal service names for container-to-container traffic. Browser API URL must use a browser-reachable hostname, not Docker service DNS. Document full stack and local modes, ports, volumes, health checks, secrets and HTTPS assumptions. Mailpit UI is local-only.

Backend env: NODE_ENV, PORT, MONGODB_URI, REDIS_HOST, REDIS_PORT, JWT_SECRET, JWT_EXPIRES_IN, FRONTEND_URL, COOKIE_SECURE, OTP_HMAC_SECRET, OTP_TTL_SECONDS=300, SMTP_HOST, SMTP_PORT, SMTP_FROM, optional SMTP credentials and TLS settings, configurable rate limits. Frontend: VITE_API_URL. Validate backend configuration at startup; no secrets in Git. Provide examples and setup instructions. Use distinct container vs local host config.

## Focused quality checks
Backend: signup validation and duplicate email, OTP success/expiry/attempt/resend behavior, unverified signin, wrong credentials, JWT guard, logout and token replay, Redis failure and rate limit. Prefer focused service units plus a small integration/E2E flow with real MongoDB/Redis/Mailpit; test cookie flags and origin policy. Frontend: form validation, localized error handling, auth initialization and protected route behavior. No arbitrary coverage target. Run lint, typecheck, tests and builds in both projects; basic GitHub Actions CI. Report only checks actually executed.

## Execution order
1. Inspect environment and scaffold both projects. Confirm project scripts and directory structure; create Compose infrastructure and env examples.
2. Backend core config, DB, Redis, error filter, auth signup/signin/me/logout and security.
3. Email verification and SMTP; integration checks.
4. Frontend architecture, API services, auth routing, pages, Joi/i18n and accessible UI.
5. Focused tests, Swagger, logging, CI, full Compose and clean-start smoke test.
6. README and AI.md final review; verify no secrets or private material in repository before public submission. User reviews before publication.

Stop and summarize changes, checks, trade-offs and outstanding issues at each milestone. Update AI.md only with actual AI contributions, corrections and verification evidence. Prioritize required functionality and delivery speed over extra features.
