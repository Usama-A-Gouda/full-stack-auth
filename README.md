# Full Stack Authentication

Signup sends a six-digit email code. Verify the email, sign in, and open the protected welcome page. Logout revokes the current session. The UI supports English and Arabic.

## Quick Start

Use Node.js 24.13.0 (`nvm use`), npm 11.x and Docker Compose. From a fresh checkout:

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
node -e 'const fs = require("node:fs"); const crypto = require("node:crypto"); const path = "backend/.env"; let text = fs.readFileSync(path, "utf8"); for (const key of ["JWT_SECRET", "OTP_HMAC_SECRET"]) text = text.replace(new RegExp("^" + key + "=.*$", "m"), key + "=" + crypto.randomBytes(32).toString("hex")); fs.writeFileSync(path, text); fs.chmodSync(path, 0o600);'
npm ci --prefix backend
npm ci --prefix frontend
```

The secret command is for a **new** `.env`; keep existing secrets on an existing installation. Both `.env` files are Git ignored.

For native development, start infrastructure, then run the two watch processes in separate terminals:

```sh
docker compose up -d mongodb redis mailpit
cd backend && npm run start:dev
```

```sh
cd frontend && npm run dev
```

For full Docker Compose, stop native backend/frontend processes, then run from the repository root:

```sh
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

| In both modes | Address |
| --- | --- |
| App | http://localhost:5173 |
| Swagger UI with working “Try it out” | http://localhost:5173/docs |
| OpenAPI JSON | http://localhost:5173/docs-json |
| Mailpit inbox | http://localhost:8025 |
| Backend readiness | http://localhost:3000/health/ready |

Open the app, sign up, read the code in Mailpit, verify the email, then sign in. The protected page displays `Welcome to the application.` in English. Swagger must be opened at the **frontend** `/docs` address: its browser requests then carry the exact allowed frontend Origin. Opening `http://localhost:3000/docs` displays the UI but its state-changing “Try it out” requests receive 403 by design. Missing or foreign Origins are also rejected; no security exception is made for Swagger. Vite uses `--strictPort`, so native development fails visibly if port 5173 is occupied. Full Compose publishes that same host port.

To run all local checks with MongoDB, Redis and Mailpit running:

```sh
npm run lint --prefix backend && npm run typecheck --prefix backend && npm run format:check --prefix backend && npm test --prefix backend && npm run test:e2e --prefix backend && npm run build --prefix backend
npm run lint --prefix frontend && npm run typecheck --prefix frontend && npm run format:check --prefix frontend && npm test --prefix frontend && npm run build --prefix frontend
```

The integration suite requires an **empty Redis DB 15** and cleans only its own data. Run one copy at a time. Mailpit is a local mail capture service, not a delivery provider.

## Requirements and versions

Use Node.js 24.13.0 (`nvm use`) and npm 11.x. Development infrastructure uses Docker Compose. Inspected CLI versions: Docker 29.10.1 and Compose 5.8.1. Each application has its own npm lockfile; no global packages or workspace framework are required.

| Component | Installed version |
| --- | --- |
| NestJS / Nest CLI / @nestjs/swagger | 11.2.12 / 11.0.24 / 11.4.8 |
| React / Vite / TypeScript / sirv | 19.3.1 / 8.4.0 / 5.9.3 / 3.0.2 |
| React Router / React Hook Form / Joi / Axios | 7.18.7 / 7.92.0 / 18.3.2 / 1.21.1 |
| i18next / react-i18next | 27.2.10 / 18.0.3 |
| Tailwind CSS / @tailwindcss/vite / Radix Slot | 4.3.5 / 4.3.5 / 1.5.0 |
| class-variance-authority / clsx / tailwind-merge | 0.7.1 / 2.1.1 / 3.7.1 |
| Vitest / RTL / jest-dom / user-event / jsdom | 5.1.2 / 16.3.3 / 8.0.0 / 14.6.13 / 29.1.1 |
| ESLint / Prettier | 10.15.0 / 3.10.1 |
| Jest / ts-jest / Supertest | 30.5.2 / 29.4.15 / 7.3.2 |
| @nestjs/mongoose / mongoose | 11.0.4 / 8.24.11 |
| @nestjs/jwt / @nestjs/throttler | 11.0.2 / 6.8.0 |
| ioredis / joi | 5.11.1 / 18.3.2 |
| argon2 / helmet | 0.45.2 / 8.3.0 |
| Nodemailer / @types/nodemailer | 10.6.1 / 8.0.2 |
| @nest-lab/throttler-storage-redis / module-alias | 1.2.0 / 2.2.3 |

NestJS 11, TypeScript 5.9 and the existing toolchain are retained for compatibility. No `npm audit fix --force`, major toolchain changes or transitive overrides were used. Milestone 3 added Nodemailer; backend simplification added the Redis throttler storage and module-alias. At milestone 5 verification, backend runtime dependencies had zero reported vulnerabilities; full backend audit reported 19 moderate development-tool findings involving Jest/Nest CLI dependency chains. Frontend audit reported zero findings. See AI.md for historical results.

## Backend configuration

Node's built-in environment-file loading runs before Nest boot. Joi validates configuration before connecting dependencies. Invalid configuration exits with field names only; values and secrets are not logged.

- Required: `MONGODB_URI`, `REDIS_HOST`, `JWT_SECRET` (32–512 characters), `FRONTEND_URL` (one exact HTTP(S) origin, no path or trailing slash).
- Defaults: `NODE_ENV=development`, `PORT=3000`, `HOST=localhost` (set `HOST=0.0.0.0` only inside the backend container), `REDIS_PORT=6379`, `REDIS_DB=0`, `JWT_EXPIRES_IN=3600` seconds (allowed 60–86400), `COOKIE_SECURE=false` outside production.
- Production requires explicit `COOKIE_SECURE=true` and an HTTPS frontend origin. Deployment assumes same-site HTTPS frontend/API origins.
- Rate settings are positive integers. TTL settings use **milliseconds**; JWT lifetime uses **seconds**.
- Required email settings: `OTP_HMAC_SECRET` (32–512 characters, different from JWT_SECRET), `SMTP_HOST`, `SMTP_FROM` (email address). `OTP_TTL_SECONDS` defaults to **300 seconds** and may only be shortened (1–300).
- SMTP defaults: `SMTP_PORT=1025`, `SMTP_SECURE=false`, `SMTP_REQUIRE_TLS=false`. Optional `SMTP_USER` and `SMTP_PASS` must be supplied together. Production requires implicit TLS (`SMTP_SECURE=true`) or STARTTLS (`SMTP_REQUIRE_TLS=true`); certificate validation is never disabled. SMTP is contacted when sending, so temporary SMTP failure does not prevent starting the API or using existing sessions.
- Frontend `VITE_API_URL` points Axios to the browser-reachable API origin (default example: `http://localhost:3000`). Axios sends HttpOnly cookies with `withCredentials: true`. Never put secrets in `VITE_*` variables.

| Limit | Default | Environment settings |
| --- | --- | --- |
| Global IP (shared across application routes) | 100 / minute | `RATE_GLOBAL_LIMIT`, `RATE_GLOBAL_TTL_MS` |
| Signup IP | 5 / 10 minutes | `RATE_SIGNUP_LIMIT`, `RATE_SIGNUP_TTL_MS` |
| Signin IP | 5 / minute | `RATE_SIGNIN_LIMIT`, `RATE_SIGNIN_TTL_MS` |
| Signin account, independently of IP | 5 / 15 minutes | `RATE_SIGNIN_ACCOUNT_LIMIT`, `RATE_SIGNIN_ACCOUNT_TTL_MS` |
| Resend IP | 3 / 10 minutes | `RATE_RESEND_LIMIT`, `RATE_RESEND_TTL_MS` |
| Verify email IP | 10 / minute | `RATE_VERIFY_LIMIT`, `RATE_VERIFY_TTL_MS` |
| Resend account | 3 / 10 minutes + 60-second cooldown | Native Redis SET NX PX and MULTI/EXEC |
| Wrong OTP attempts | 5 per issued code | Fixed OTP policy |

The account limit uses the normalized email's SHA-256 digest and applies equally to nonexistent, unverified and verified accounts. It counts all signin attempts, including successful ones. The Nest throttler uses @nest-lab/throttler-storage-redis with the managed ioredis connection and a small 503 error boundary; there is no in-memory fallback. The library increments hit counts during a block, unlike the former custom storage. Its block expires independently of those hit counts. Express does not trust forwarded IP headers. A reverse-proxy deployment will need an explicit trusted-proxy policy before use. IP, account and OTP cooldown limits all return the same 429 envelope and standard `Retry-After` header in rounded-up whole seconds. When account cooldown and resend budget both block, Retry-After reports the longer remaining wait.

## Implemented API

| Endpoint | Request | Success |
| --- | --- | --- |
| `POST /auth/signup` | `name`, `email`, `password` | 201, `{ data: { id, name, email } }`; unverified account, verification email accepted by SMTP, no cookie |
| `POST /auth/signin` | `email`, `password` | 200, same user envelope, HttpOnly JWT cookie; requires verified user |
| `GET /auth/me` | Session cookie | 200, same user envelope |
| `POST /auth/logout` | Session cookie | 204, current token revoked and cookie cleared |
| `POST /auth/verify-email` | `email`, `otp` (six-digit string) | 204, email marked verified, no cookie |
| `POST /auth/resend-verification` | `email` | 204, generic response for eligible/missing/already verified accounts, subject to limits |

All failures use `{ "errors": [{ "code": "...", "field": "..." }] }`; `field` is optional. The global filter preserves HTTP exception status, normalizes parser errors, maps dependency failures to 503 and sanitizes unknown failures to 500. It never returns translated messages, raw exceptions, passwords, hashes or JWTs.

Codes include specific validation reasons (400, below), `OTP_INVALID_OR_EXPIRED` / `OTP_ATTEMPTS_EXCEEDED` (400), `EMAIL_DELIVERY_FAILED` (503), `INVALID_CREDENTIALS` / `INVALID_SESSION` (401), `EMAIL_NOT_VERIFIED` / `ORIGIN_REJECTED` (403), `EMAIL_ALREADY_EXISTS` (409), `RATE_LIMITED` (429), `DEPENDENCY_UNAVAILABLE` (503) and sanitized generic HTTP/internal codes. Definitions and collection names are centralized `as const` values in `src/core/constants/`.


| Validation rule | Code |
| --- | --- |
| Missing or empty required field | `FIELD_REQUIRED` |
| Wrong JSON value type | `INVALID_TYPE` |
| Name/email length bounds | `STRING_TOO_SHORT`, `STRING_TOO_LONG` |
| Invalid email format | `INVALID_EMAIL` |
| Unknown submitted property | `UNKNOWN_FIELD` (no echoed field name) |
| Password length | `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG` |
| Missing ASCII letter / digit / punctuation | `PASSWORD_LETTER_REQUIRED`, `PASSWORD_NUMBER_REQUIRED`, `PASSWORD_SPECIAL_REQUIRED` |
| OTP length or digits | `OTP_FORMAT_INVALID` |

The pipe derives allowed response fields from its Joi object schema and reports all distinct rule failures. It does not contain auth field names. `ApiException` carries fields derived from static application schemas/literals; the global filter strips fields from arbitrary other HTTP exceptions. No Joi messages, supplied values or dynamic unknown keys are reflected. `VALIDATION_ERROR`/`INVALID_FORMAT` remain safe fallbacks for additional schemas.

Validation rejects unknown properties and reports all field errors. Names are trimmed, 3–100 characters. Emails are trimmed/lowercased, valid and at most 254 characters. Signup passwords are 8–128 characters and require an ASCII letter (`A-Z`/`a-z`), ASCII digit and printable ASCII punctuation (`!`–`/`, `:`–`@`, `[`–backtick, `{`–`~`). Whitespace is preserved and does not count as punctuation. Other Unicode characters are allowed but do not satisfy those three requirements. Signin requires a nonempty password of at most 128 characters without reapplying signup complexity. JSON request bodies are capped at 16 KiB.

The `users` collection has a unique normalized-email index, timestamps, a default-false `isEmailVerified`, and password/OTP digests excluded from default selection. The OTP expiry is a date field, never a TTL index, so expiry cannot delete a user document. Index initialization completes before accepting requests; duplicate-key races map to 409. Argon2id uses 19 MiB memory, two iterations and parallelism one. Missing accounts still perform a password verification against a dummy hash. Only a verified account with a correct password can receive a session.

## Email verification and recovery

- Codes use `crypto.randomInt(0, 1000000)` padded to six digits. The user document holds only an email-bound SHA-256 HMAC digest, expiry date and failed-attempt count; the digest is excluded from default selection and every API response. The separate OTP HMAC secret also derives opaque Redis account-limit keys. Plaintext exists only while sending and in the recipient's email.
- MongoDB conditional updates enforce the five-attempt limit and reject expired codes. Successful verification sets `isEmailVerified=true` and unsets all OTP state in one atomic update to the same document. A resend replaces the old digest and resets expiry/attempts; the update condition prevents an old verification attempt from changing a newer issue. An accidental collision with the currently stored digest is retried.
- Resend reserves a 60-second account cooldown with Redis `SET NX PX`, then increments a ten-minute quota with `MULTI/EXEC` using `INCR` and `PEXPIRE NX`. The quota is three per account and the same limits apply to missing and verified addresses without sending mail. IP limits remain separate. A denied quota attempt has already reserved cooldown, so near the quota-window boundary the wait may be up to 60 seconds longer; this was approved during backend simplification. `Retry-After` reports the longer active deadline.
- Initial signup starts cooldown without consuming the resend quota. It replaces a phantom cooldown created by a prior missing-account resend, so a newly created user receives its first code. Failed SMTP delivery leaves the unverified user recoverable by resend after cooldown. Cleanup unsets OTP fields only if the digest still matches the failed delivery, preserving any newer issuance. A failed resend does not restore an older code.
- Redis failure denies resend/signup limits with 503, and MongoDB failure denies OTP operations with 503. If MongoDB is unavailable before verification, the code is not consumed; after recovery the same valid code can be retried. SMTP acceptance is not proof of final external mailbox delivery. There is no custom Lua, TTL index on OTP expiry, distributed lock, cron job, MongoDB transaction, queue, automatic login or verification bypass.

## Cookies, CSRF, revocation and logging

- Cookie name: `auth_session`; HttpOnly, SameSite=Strict, Path=/, no Domain attribute. Secure follows validated configuration; Max-Age matches JWT lifetime. Logout clears matching attributes only after revocation succeeds.
- JWTs use HS256 with `sub`, random UUID `jti`, `iat`, `exp`; signature, algorithm, expiry and claim shapes are verified. Cookies are the only session input; Authorization bearer headers are not used. No refresh token or frontend token storage.
- Redis key `auth:revoked:<jti>` expires with the token's remaining lifetime. Protected requests check revocation; Redis outages return 503. Logout must not report success or clear the cookie if revocation fails. Logout revokes only the current token.
- CORS allows exactly `FRONTEND_URL` with credentials. Every state-changing request must carry that exact Origin, including command-line clients. Missing Origin, `null` or an untrusted Origin is rejected with 403. GET/HEAD can omit Origin, but still require authentication where applicable. Allowed-origin preflight is supported. Helmet supplies security headers; responses disable caching.
- Nest's built-in `ConsoleLogger` emits JSON. Request logs contain generated request ID, registered router template (or `unmatched`), method, status and duration only. Request logging reads the router template rather than repeating endpoint names or recording actual URLs/parameters/query values. Authentication logs record successful signup/signin/logout/verification/resend events; email delivery logs record accepted/failed events without recipients or message contents. Error/startup diagnostics use safe categories and config field names, never raw exception messages/stacks, request bodies, email addresses, cookies, passwords or secrets.

## Infrastructure and deployment boundary

Compose tags are `mongo:8.0`, `redis:7.4-alpine`, `axllent/mailpit:v1.27.4`; MongoDB/Redis minor tags can receive patch updates. The running services inspected in milestone 2 reported MongoDB 8.0.38 and Redis 7.4.12. Ports bind to loopback. MongoDB and Redis use named persistent volumes and health checks. Redis uses AOF persistence and `noeviction`; losing persisted Redis state can undo revocation before JWT expiry. Mailpit captures local email only and its messages are ephemeral.

```sh
docker compose logs mongodb redis mailpit
docker compose stop
docker compose down
```

`down` preserves volumes; `down -v` deletes stored data. To evaluate all five services from a clean application start, stop native backend/frontend processes, keep the ignored `backend/.env` with generated secrets, then run:

```sh
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Compose builds multi-stage backend/frontend images. The backend receives secrets at runtime from `backend/.env`; they are excluded from both build contexts and images. Internal connections use `mongodb`, `redis` and `mailpit`; the frontend build embeds `VITE_API_URL` (default `http://localhost:3000`), which must be browser-reachable. Set it in the shell before `docker compose up --build -d` and rebuild the frontend if the browser API origin changes. The frontend serves built files with `sirv` on container port 4173 with SPA fallback and forwards `/docs`, `/docs-json` and `/auth` to the backend; the host exposes it at `localhost:5173`. All five host ports bind to `127.0.0.1`. MongoDB, Redis, Mailpit, backend and frontend have health checks; the applications start after their dependencies report healthy. The backend readiness route pings MongoDB and Redis, while `/docs-json` remains an API documentation route. Nest handles SIGTERM with shutdown hooks.

The default full Compose profile is **local evaluation over HTTP**: `APP_NODE_ENV=development`, `COOKIE_SECURE=false`, `FRONTEND_URL=http://localhost:5173`, Mailpit SMTP and loopback-only ports. Production requires HTTPS at a deployment ingress, `APP_NODE_ENV=production`, `COOKIE_SECURE=true`, an HTTPS `FRONTEND_URL`, a browser-reachable HTTPS `VITE_API_URL`, and a real TLS-enabled SMTP service (`SMTP_SECURE=true` or `SMTP_REQUIRE_TLS=true`). The backend validates these settings at startup. The local Compose template is not a production TLS ingress or production email configuration.

If the Docker daemon denies access, use your administrator workflow (for example `sudo docker compose up --build -d`) and inspect `sudo docker compose ps`; do not change source or disable security to work around socket permissions.

## CI

[`.github/workflows/ci.yaml`](.github/workflows/ci.yaml) uses Node 24.13.0 from `.nvmrc`, `npm ci` in each independent project, lint/typecheck/format/unit tests/build for both projects, and backend integration tests with real MongoDB, Redis and Mailpit service containers. GitHub Actions waits for container health checks that execute MongoDB ping, Redis PONG and Mailpit readiness checks. The workflow does not deploy. It was parsed and formatted locally; a hosted GitHub run has not been performed.

## Structure and checks

Backend `src/core/` contains config, database, redis, mail, constants, filters, guards, logging and pipes. `src/features/auth/` contains the controller, service, module, Joi schemas/types, Mongoose model, session service, email-verification service, native Redis resend-limit service, guard and unit tests. There are no generic repositories or unused directories. Backend `@/` imports resolve through TypeScript paths, Jest module mapping and module-alias in both watch and production processes. Both apps share the root `.prettierrc.json`; no frontend files were changed during backend simplification.

```sh
npm run lint --prefix backend
npm run typecheck --prefix backend
npm test --prefix backend
npm run test:e2e --prefix backend
npm run build --prefix backend
npm run format:check --prefix backend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
npm run test --prefix frontend
npm run format:check --prefix frontend
```

`npm test` runs unit suites from `src/**/*.spec.ts` with `jest.config.json`, without external services. Isolated controller/filter tests also exercise their HTTP boundaries using test-only dependency fixtures; they do not constitute an end-to-end login flow.

`test:e2e` uses separate `test/jest-e2e.json` and requires real local MongoDB on 27017, Redis on 6379, and Mailpit SMTP/API on 1025/8025. It creates a unique `full_stack_auth_test_*` database and reserves **empty Redis database 15**. It refuses to use a nonempty Redis DB 15, deletes only suite-owned keys and drops its unique MongoDB database on completion. Do not run multiple copies concurrently or share DB 15 with other applications. It does not flush databases or alter application users. Verification goes through the actual emailed code and HTTP endpoint, never a seeded verified user or an auth bypass. Mailpit messages use unique test recipients and cleanup deletes only those message IDs (never all mail).

The suite covers the complete signup → email → verify → signin → me → logout → rejected replay flow, expiry, five failed attempts, concurrent consumption/resend, cooldowns, account/IP limits, old-code rejection, generic resend, real SMTP connection failures and recovery, a MongoDB disconnect before verification, and missing-account resend followed by signup. Expiry tests move only an isolated MongoDB OTP expiry into the past; cooldown tests shorten only isolated Redis deadlines; production policy is unchanged. SMTP failure uses a second application configured with an unreachable local SMTP port while keeping real MongoDB/Redis; recovery uses the normal Mailpit transport. Core auth/security regressions remain included.

Milestone 4 adds signup, verification with resend and direct-entry email, signin, protected welcome, logout and not-found routes. Auth state is in memory and reloaded through `/auth/me`; only the selected language is stored locally. The Axios interceptor uses a 15-second timeout and rejects normalized errors while preserving status, field codes and `Retry-After`; forms translate codes at render time. English and Arabic layouts use LTR/RTL. Focused frontend tests cover Joi rules, API errors, auth initialization/route guards and signup form behavior. Browser checks used the real backend, MongoDB, Redis and Mailpit. Milestone 5 adds Swagger, CI and full Compose. Route-level lazy loading reduced the initial JavaScript bundle from about 205 kB to 137 kB gzip; auth form code loads on demand. The native built app was checked with `sirv-cli` during milestone 5 for direct routes, refresh, session retention and logout. A user-assisted final Compose build was also exercised in Chromium through signup, Mailpit OTP, verification, signin, refresh and logout; the Docker socket still prevented direct inspection of `compose ps` from this agent. See AI.md for executed checks, the user-assisted full Compose browser flow and the Docker socket permission limitation. The real-dependency integration suite passed after a safe diagnostic was added, but two intermittent 503s observed during repetition remain unexplained. See [PLAN.md](PLAN.md), [AGENTS.md](AGENTS.md) and [AI.md](AI.md) for scope and actual verification. Nothing was committed, pushed or published.

Implementation references: [Nest rate limiting](https://docs.nestjs.com/security/rate-limiting), [Nest logging](https://docs.nestjs.com/techniques/logger), [Nest Mongoose integration](https://docs.nestjs.com/techniques/mongodb). Email references: [Nodemailer SMTP](https://nodemailer.com/smtp), [Mailpit API](https://mailpit.axllent.org/docs/api-v1/). Installed package interfaces were inspected for compatibility.


Earlier review diffs remain local artifacts and are ignored by Git. They are not part of the final repository.
