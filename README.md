# Full Stack Authentication

[![CI](https://github.com/Usama-A-Gouda/full-stack-auth/actions/workflows/ci.yaml/badge.svg?branch=main)](https://github.com/Usama-A-Gouda/full-stack-auth/actions/workflows/ci.yaml)

A React and NestJS authentication app with email verification, HttpOnly cookie sessions, and an English/Arabic interface. The flow is signup → email verification → signin → protected welcome page → logout. The welcome page displays `Welcome to the application.` in English.

## Docker Quick Start

Docker Compose runs the frontend, backend, MongoDB, Redis, and Mailpit. No local Node.js installation or `npm ci` is needed for this mode.

1. Copy the backend configuration for a new checkout:

   ```sh
   cp backend/.env.example backend/.env
   chmod 600 backend/.env
   ```

2. Run `openssl rand -hex 32` twice. Put the two **different** results in `JWT_SECRET` and `OTP_HMAC_SECRET` in `backend/.env`. Keep an existing `.env` and its secrets if this is not a fresh installation.
3. Start the stack from the repository root:

   ```sh
   docker compose up --build -d
   docker compose ps
   ```

| Service           | URL                                |
| ----------------- | ---------------------------------- |
| App               | http://localhost:5173              |
| Swagger UI        | http://localhost:5173/docs         |
| Mailpit inbox     | http://localhost:8025              |
| Backend readiness | http://localhost:3000/health/ready |

Sign up in the app, read the six-digit code in Mailpit, verify the email, and sign in. Open Swagger at the **frontend** URL above so its “Try it out” requests use the allowed Origin. The API also exposes OpenAPI JSON at `http://localhost:5173/docs-json`.

Compose publishes ports only on loopback. MongoDB and Redis data persist in named volumes; Mailpit messages are temporary. Use `docker compose down` to stop and remove containers while preserving volumes. The default Compose settings are for local HTTP evaluation with Mailpit.

## Native Development

Use Node.js 24.13.0 (`nvm use`), npm 11.x, and Docker Compose. Prepare the same `backend/.env` secrets as above, then:

```sh
cp frontend/.env.example frontend/.env
npm ci --prefix backend
npm ci --prefix frontend
docker compose up -d mongodb redis mailpit
```

Run the watch processes in separate terminals:

```sh
cd backend && npm run start:dev
```

```sh
cd frontend && npm run dev
```

The app, Swagger, and Mailpit use the same URLs as Docker Quick Start. Stop native processes before running the full Compose stack because both modes use ports 3000 and 5173. Vite uses `--strictPort` and will not silently switch ports. The frontend example sets `VITE_API_URL=http://localhost:3000`; this must remain a browser-reachable API URL.

## API and Architecture

| Endpoint                         | Success                                          |
| -------------------------------- | ------------------------------------------------ |
| `POST /auth/signup`              | 201; creates an unverified user and sends a code |
| `POST /auth/verify-email`        | 204; verifies the email                          |
| `POST /auth/resend-verification` | 204; generic response, subject to limits         |
| `POST /auth/signin`              | 200; returns the user and sets a session cookie  |
| `GET /auth/me`                   | 200; returns the authenticated user              |
| `POST /auth/logout`              | 204; revokes the current session                 |

Success responses wrap data as `{ "data": ... }` except for 204 responses. Failures use `{ "errors": [{ "code": "...", "field": "..." }] }`, with an optional `field`. HTTP status is preserved; backend errors contain stable codes rather than translated or internal messages. Swagger documents request and response contracts.

The repository has independent `backend/` and `frontend/` npm projects and lockfiles. NestJS groups shared configuration, database, Redis, mail, and error handling under `src/core/`, with the six auth endpoints under `src/features/auth/`. React uses thin pages, an auth module, in-memory auth state, Axios, Joi forms, and English/Arabic translations. Only the selected language is stored in browser storage. Backend configuration is validated at startup; the sample files are `backend/.env.example` and `frontend/.env.example`.

## Security and Email Verification

- Passwords are hashed with Argon2id. JWTs use unique session IDs and are sent only in HttpOnly, SameSite=Strict, host-only cookies. Redis tracks revoked sessions until token expiry; protected requests fail with 503 if Redis is unavailable.
- CORS allows the configured frontend Origin with credentials. State-changing requests require that exact Origin, including requests made outside a browser. The frontend Swagger proxy preserves this rule. Helmet, Redis-backed IP/account rate limits, bounded inputs, and sanitized JSON logs are enabled.
- Signup emails a six-digit code valid for up to five minutes. The user document stores only an email-bound HMAC digest, expiry, and failed-attempt count; five wrong attempts exhaust a code. MongoDB conditional updates make verification single-use. Resend has a 60-second account cooldown and a three-per-ten-minute account limit, plus IP limits. SMTP failure leaves an unverified account recoverable through resend.
- The local stack uses HTTP and Mailpit. An actual deployment needs same-site HTTPS frontend/API origins, `COOKIE_SECURE=true`, a real TLS-enabled SMTP service, and the matching `FRONTEND_URL` and browser-facing `VITE_API_URL`. Redis persistence uses AOF and `noeviction`; losing its data before JWT expiry could undo a logout revocation.

## Tests and CI

With MongoDB, Redis, and Mailpit running, execute from the repository root after `npm ci` in each project:

```sh
npm run lint --prefix backend
npm run typecheck --prefix backend
npm run format:check --prefix backend
npm test --prefix backend
npm run test:e2e --prefix backend
npm run build --prefix backend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run format:check --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
```

The backend E2E suite uses real MongoDB, Redis, and Mailpit, including the emailed-code signup → verification → signin → logout flow. It requires an **empty Redis database 15** and should run only once at a time; it cleans its own test data. The [GitHub Actions workflow](.github/workflows/ci.yaml) runs these checks with healthy service containers. Its [first published run](https://github.com/Usama-A-Gouda/full-stack-auth/actions/runs/46060432396) succeeded.

## Known Limitations

- Mailpit captures local messages; SMTP acceptance does not guarantee delivery to a real inbox.
- Intermittent 503 responses were observed during earlier repeated integration runs. Their cause remains unidentified; later runs and the published CI run passed. No fix is claimed.
- The last local dependency audit reported 19 moderate findings in backend development-tool dependencies, none in backend runtime dependencies or the frontend. No forced audit fix was applied.
- The local Compose template does not provide HTTPS ingress or production email delivery. Docker image sizes were not measured during final review because the agent lacked Docker daemon access.

See [AI.md](AI.md) for the dated development record, decisions, corrections, executed checks, and publication update. [PLAN.md](PLAN.md) records the agreed assessment scope.
