# AI-Assisted Development

## Status
Milestones 1–6 were implemented on 2026-11-27. The developer subsequently published the repository at https://github.com/Usama-A-Gouda/full-stack-auth, and the first GitHub Actions CI run succeeded on commit `7432a12`. Earlier milestone entries are historical snapshots: statements that publication or hosted CI had not yet occurred describe their status at that time. The previously observed intermittent 503 and development-tool audit findings remain unresolved.

## Tools and workflow
ChatGPT was used as a collaborative planning assistant to discuss the requirements, architecture, security trade-offs and development workflow. The discussion was primarily in Arabic; the notes below summarize it in English. Codex is intended for implementation in small milestones, with review and validation between stages. Actual milestone contributions are recorded below.

## Effective planning approaches
The developer provided the original task and proposed concrete technology and architecture choices rather than asking AI to generate a complete solution without constraints. Discussion proceeded feature by feature, comparing trade-offs and refining the scope. The developer also provided examples of existing backend exception filters, frontend Axios interceptors and Next.js middleware to communicate preferred patterns. These examples informed the design; they are not intended to be copied into the public repository.

Examples of effective requests (English paraphrases of the Arabic discussion, not verbatim prompts):
- Evaluate the proposed React/NestJS/Mongoose/JWT/Redis stack, including its advantages and disadvantages.
- Explain HttpOnly cookies versus localStorage bearer tokens and their security implications.
- Adapt a feature-based backend and frontend structure and unified error handling to this small application.
- Explain JWT jti and how Redis revocation can invalidate one session without affecting others.
- Keep the solution simple: no Nginx, no backend translation and a smaller focused test suite.

## Developer decisions and AI suggestions
| Topic | Decision and rationale |
|---|---|
| React vs Next.js | Developer chose plain React with Vite to match the task and avoid an unnecessary framework. |
| MongoDB | Developer preferred Mongoose over Prisma. |
| Auth | Developer proposed JWT without refresh tokens and Redis-based revocation; AI explained jti, TTL and cookie trade-offs; developer accepted HttpOnly cookies. |
| Structure | Developer proposed core/features on the backend and pages/modules/components on the frontend. AI adapted the initial structure to these conventions. |
| Localization | Developer rejected backend localization; backend returns stable error codes and frontend translates them. |
| Errors | Developer supplied existing patterns; AI proposed retaining the error envelope but rejecting normalized Axios failures instead of resolving them. Developer accepted. |
| Infrastructure | Developer explicitly rejected Nginx; discussion also rejected Loki/Grafana to avoid unnecessary infrastructure. |
| Tests | Developer accepted reducing exhaustive tests to focused meaningful coverage. |
| Email verification | Developer added email ownership verification and chose six-digit OTPs with five-minute expiry rather than AI's suggested verification links. |
| Development | AI proposed running only infrastructure in Docker during local development and using native watch processes, with full Compose for delivery. |

## AI-assisted implementation — milestone 1 (2026-11-27)

### User request and scope
The user asked in Arabic to read PLAN.md, AGENTS.md and AI.md in full, inspect the environment, scaffold NestJS and React/Vite/TypeScript, prepare the agreed structure, development MongoDB/Redis/Mailpit Compose, environment examples and Gitignore, verify both apps, and report actual work. Authentication and business logic were explicitly excluded. No later milestone was implemented and no human review has been claimed.

### Approach and generated/modified areas
- Read all three instruction/planning files before implementation. Inspected repository status, files, Node/npm, Docker/Compose, socket permissions and listening ports. Only the three user-provided planning/instruction files existed, all untracked; preserved PLAN.md and AGENTS.md unchanged.
- Used the official Nest and create-vite scaffolding commands without global installs or nested Git repositories. Reduced generated output to the required bootstraps; removed demo assets, sample Nest controller/service and unrelated generated material.
- Backend: `src/main.ts`, empty `src/app.module.ts`, a Jest/Supertest application boot smoke test in `test/`, strict TypeScript, ESLint, Prettier, npm scripts and independent lockfile. Node's built-in environment loading avoids an additional configuration dependency at this stage. Native development listener binds to localhost. No API endpoints exist yet.
- Frontend: React entry point with an explicit root-element check instead of a non-null assertion, thin `App.tsx` and `pages/StartPage.tsx`, minimal CSS, strict TypeScript, ESLint, Prettier, fixed localhost development port and independent lockfile.
- Root: `compose.yaml`, `.gitignore`, `.nvmrc`, README.md and this updated record. Environment examples live in both apps; copied them to ignored local `.env` files without secrets. JWT/OTP secrets are blank placeholders. Only backend PORT is currently consumed; full configuration validation and dependency integration remain milestone 2.
- Compose contains only MongoDB, Redis and Mailpit, with loopback host ports and health checks. MongoDB/Redis use named volumes; Redis enables AOF and noeviction. Mailpit messages are ephemeral. Full application containers are deferred to milestone 5.
- Followed the explicit no-empty-directories rule: future core/features/auth and frontend modules/services/routes/etc. are documented in README and will be created with actual code. No speculative constants, services, aliases or auth placeholders were added.

### Observed environment and final versions
- Linux x86_64; Node 24.13.0, npm 11.6.2; Docker CLI 29.10.1, Compose 5.8.1. Docker server version could not be read.
- NestJS 11.2.12; installed Nest CLI 11.0.24; React/React DOM 19.3.1; Vite 8.4.0; @vitejs/plugin-react 6.3.0.
- TypeScript 5.9.3, ESLint 10.15.0, typescript-eslint 8.74.0 and Prettier 3.10.1 in both projects. Jest 30.5.2, ts-jest 29.4.15 and Supertest 7.3.2 in backend.
- Compose image tags: mongo:8.0, redis:7.4-alpine, axllent/mailpit:v1.27.4. Remote manifests exist; images were not run, so exact MongoDB/Redis patch versions were not measured. MongoDB/Redis minor tags can receive updates.
- Chrome 143.0.7499.169 was already installed and used headlessly for a rendered DOM smoke check.

## Corrections and observed issues — milestone 1
- Initial Nest CLI 12.0.15 scaffolding emitted engine warnings: transitive Angular/schematics packages require Node 24.15+ on the Node 24 line, newer than installed 24.13. It also generated Observe/deployment tooling, Oxlint, Vitest and agent files outside the agreed plan. Removed only this newly generated backend and regenerated using CLI 11.0.10, then updated the installed CLI within major 11 to 11.0.24. No Observe linking, telemetry setup or extra skills were performed.
- create-vite 9.4.0 generated Oxlint and TypeScript 7. Replaced Oxlint with the agreed ESLint and selected TypeScript 5.9.3 within typescript-eslint's supported range. Explicit strict mode was added to both frontend compiler configurations and the backend config.
- Removed the Nest template's relaxed lint rules (`no-explicit-any: off`, warning-only unsafe/promise rules); checks now fail on those issues. Lint does not auto-fix during verification.
- Initial ESLint 9 installation warned that it was unsupported. Updated both projects to compatible ESLint 10. Initial backend audit had 25 findings (1 low, 21 moderate, 3 high); after CLI/ESLint updates, 19 moderate development-tool findings remain, with no high/critical findings. They involve Jest/Nest CLI chains through glob/minimatch. Suggested major/downgrade audit fixes were not blindly applied and no forced overrides were introduced.
- Docker commands failed with permission denied for `/var/run/docker.sock`; current user is not in the socket's docker group. `sudo -n docker info` required a password. Did not modify host permissions/groups or ask for credentials. Infrastructure runtime checks require the developer to arrange Docker access and rerun the documented command.

## Verification — AI executed, milestone 1

Commands executed (from the root unless an application directory is specified):

| Command/check | Observed result |
| --- | --- |
| `cat PLAN.md AGENTS.md AI.md`, `git status --short`, file inspection | Read complete files; repository contained only planning/instruction files. |
| `node --version`, `npm --version`, `docker --version`, `docker compose version`, `uname -m`, `ss -ltn` | Recorded versions; planned application/infrastructure ports were initially free. |
| `npm view` version/engine/peer/dependency queries | Checked scaffold and tooling compatibility; discovered the issues described above. |
| `npm exec --yes --package=@nestjs/cli@12.0.15 -- nest new backend --package-manager npm --skip-git --strict --skip-install` | Generated unused initial scaffold; replaced for compatibility/scope reasons. |
| Same Nest command using `@nestjs/cli@11.0.10` | Successfully generated the retained Nest 11 base. |
| `npm exec --yes --package=create-vite@9.4.0 -- create-vite frontend --template react-ts --no-interactive` | Successfully generated React/TypeScript base. |
| `npm install --prefix backend`, `npm install --prefix frontend` | Installed per-project dependencies and generated independent lockfiles. |
| Frontend `npm install --save-dev eslint@^10 @eslint/js@^10`; backend same plus `@nestjs/cli@11.0.24` | Updated compatible existing tools; final dependency trees resolve. |
| `npm run format` in each app | Formatted generated/modified files. |
| `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check` in each app | All passed. |
| Backend `npm test` | One suite / one smoke test passed: module boots and POST /auth/signin returns 404. No business/security behavior is implemented or claimed tested. |
| Backend `npm run start:dev`, HTTP GET localhost:3000 | Native watch process started with zero TypeScript errors; expected 404 from an application with no routes. |
| Backend `PORT=3001 npm run start:prod`, HTTP GET localhost:3001 | Built application started successfully; expected 404; environment override honored. |
| Frontend `npm run dev`, HTTP GET localhost:5173 and transformed StartPage module | Vite started; both resources served successfully. |
| `google-chrome --headless --disable-gpu --dump-dom http://localhost:5173/` | Rendered main heading and setup text confirmed in DOM, rather than checking HTML shell alone. |
| Watch reload checks | Vite reported HMR after touching the page; a temporary trailing newline in app.module.ts triggered Nest incremental compilation and restart with zero errors. The newline was then removed. |
| `docker compose config --quiet` | Passed static Compose validation. |
| `docker manifest inspect` for each configured image | All three remote image manifests resolved. |
| `docker info`, `docker compose up -d mongodb redis mailpit`, `sudo -n docker info` | Blocked by socket permissions / required sudo password; no container health, DB, Redis or SMTP runtime verification. |
| `npm ls --depth=0` in each app | Passed; final versions recorded above and in lockfiles. |
| Frontend `npm audit --json` | Zero reported vulnerabilities. |
| Backend `npm audit --omit=dev --json` | Zero reported runtime dependency vulnerabilities. |
| Backend `npm audit --json` | 19 moderate development-tool findings remain; command exits 1. |
| `git check-ignore` for local `.env` and example files | Local environment files ignored; example files not ignored. |

Final `docker compose config --quiet`, backend formatting and `git diff --check` passed. Stopped all application smoke-test processes and confirmed the test ports were no longer listening.

No frontend unit tests were added for the static placeholder page; Vitest/React Testing Library remain for the feature milestone. No auth tests, database integration tests, CI, production deployment, commit, push or publication were performed. Docker runtime verification remains outstanding. Next planned work is milestone 2, only on user request; resolve local Docker access before dependency integration.


## AI-assisted implementation — milestone 2 (2026-11-27)

### Actual user request and human input
The user requested a full reread of PLAN.md, AGENTS.md and AI.md, then backend core, Joi environment/input validation, MongoDB/Mongoose, Redis, centralized constants, the error envelope/filter, built-in structured logging, User/Auth modules, signup/signin/me/logout, Argon2id/JWT/HttpOnly cookies, revocation and Redis-backed limits/CORS/CSRF/Helmet. They explicitly deferred OTP, frontend implementation and the complete authentication-flow test, required real dependency checks, prohibited auth bypasses, and requested separate unit/E2E scripts, safe bootstrap diagnostics, shared formatting, and no forced/random dependency upgrades.

Read all three files and inspected the current source/configuration/environment before editing. Docker CLI access was still denied and neither service was initially listening. Asked the developer to start `sudo docker compose up -d mongodb redis`; the developer replied that both were running. Confirmed their listening ports and then performed real client/integration checks. This was the only new human operational input; no code review or acceptance is claimed.

### Generated or modified areas
- Added `backend/src/core/config/` for a typed Joi-validated environment provider and shared app setup. Required current-stage configuration is validated before dependency initialization. SMTP/OTP fields remain reserved, not implemented or required. Preserved existing local environment settings and filled only the blank JWT secret with a cryptographically random value in the ignored `.env`, without printing it; file mode set to 0600.
- Added `core/database/database.module.ts` using Nest Mongoose integration, bounded connection timeouts, disabled buffering and safe initialization failure categories. Added `core/redis/` with lifecycle management, bounded/fail-closed operations, token revocation and a focused atomic Lua rate-counter adapter implementing Nest Throttler's storage interface.
- Added `core/constants/collections.ts` and `error-codes.ts` using `as const`; `core/filters/global-exception.filter.ts`, `core/pipes/joi-validation.pipe.ts`, `core/guards/rate-limit.guard.ts` and `core/logging/safe-error.ts`.
- Implemented `features/auth/`: module, thin controller, focused auth and session services, guard, explicitly typed contracts, Joi schemas, Mongoose user model and focused tests. The unique email index is ready before requests; duplicate races map to 409; responses contain only id/name/email. Password hashes are Argon2id and excluded from default model selection.
- Updated `main.ts`/`app.module.ts` to wire modules and global guards/filter, configure security/request logging, validate dependencies on startup, and produce safe JSON failure diagnostics. Uses only Nest's built-in ConsoleLogger for logging.
- Split Jest configuration: root `backend/jest.config.json` selects actual unit suites; `test/jest-e2e.json` selects real-dependency integration tests with separate setup. Replaced the old scaffold smoke test. Added shared test configuration fixtures with generated test secrets.
- Replaced the two per-app Prettier configs with root `.prettierrc.json`; frontend code/config changes are formatting only (semicolons), with no new feature or dependency. Updated backend `.env.example`, package manifest/lockfile, README.md and this record. PLAN.md, AGENTS.md and Compose architecture were preserved.

### Implementation decisions within the agreed scope
- Configuration uses the existing Node environment-file loader plus Joi and a small global provider, without adding another config library. Added `REDIS_DB` (default 0) for ordinary Redis selection and isolated integration testing on reserved database 15. No test-only security flags or routes exist in application code.
- Missing/null/untrusted Origin is rejected on every state-changing request, including non-browser clients. GET/HEAD may omit Origin; authentication remains mandatory on protected endpoints. CORS permits only the exact configured origin with credentials. Express does not trust forwarded IP headers. JSON bodies are limited to 16 KiB.
- Signup names are trimmed; emails are trimmed/lowercased; passwords are preserved. Complexity semantics are ASCII letters, ASCII digits and printable ASCII punctuation. Whitespace does not satisfy punctuation; Unicode may be present but does not satisfy those requirements. Signin does not reapply signup complexity.
- Signup intentionally only persists an unverified user at this stage, with no cookie and no email-delivery claim. Correct passwords for unverified users return 403; invalid credentials remain generic 401. A dummy Argon2id hash supports comparable password work for nonexistent accounts. No user is marked verified in the real integration suite.
- JWT uses HS256, sub/jti/iat/exp and a default one-hour lifetime. Session cookies are HttpOnly, host-only, Path=/ and SameSite=Strict; Secure is configuration-controlled and mandatory in production. Logout clears matching cookie attributes only after revocation succeeds. Redis errors remain 503, not 401 or successful logout.
- Throttler uses shared Redis fixed-window counters, atomic increments/block expiry, shared global IP keys across routes, route-specific signup/signin budgets, and a separate normalized-account signin budget (default five attempts/15 minutes). Account counters apply equally to every account state and count all attempts. Redis never falls back to process-local state. No additional third-party Redis storage package was needed.
- Built-in JSON logging records generated request ID, known route label, method, status and duration. Error diagnostics expose only safe categories/config field names, not raw exceptions, bodies, cookies, credentials or database URLs. Bootstrap suppresses raw framework/provider exception output and exits nonzero after a safe diagnostic; partially initialized failed processes are terminated.
- Real integration tests create a unique MongoDB test database and require empty reserved Redis DB 15; they clean their own keys/database without FLUSHDB/FLUSHALL. The complete verified-user HTTP flow remains deferred. Isolated auth-service/controller unit fixtures test verified-user branches and cookie contracts without adding any application bypass.

### Added dependencies and compatibility evidence
Installed only planned runtime libraries after inspecting npm engine/peer metadata and the Nest Throttler/Mongoose installed interfaces:

| Dependency | Installed version |
| --- | --- |
| @nestjs/mongoose | 11.0.4 |
| mongoose | 8.24.11 |
| @nestjs/jwt | 11.0.2 |
| @nestjs/throttler | 6.8.0 |
| ioredis | 5.11.1 |
| joi | 18.3.2 |
| argon2 | 0.45.2 |
| helmet | 8.3.0 |

Existing Node 24.13.0, npm 11.6.2, NestJS 11.2.12, TypeScript 5.9.3 and test/lint toolchain were retained. Direct network inspection reported MongoDB 8.0.38 and Redis 7.4.12, Redis PONG, `appendonly=yes` and `maxmemory-policy=noeviction`. Mailpit was not exercised in this milestone.

### Observed issues and corrections
- Docker daemon permissions still prevented agent CLI control; the developer started services. Live client connections then succeeded, so tests did not substitute mocks for infrastructure verification or alter host permissions.
- Initial storage typing assumed `ThrottlerStorageRecord` was re-exported from the package root; the installed package does not export it there. Used the public interface's method return type instead of an internal deep import or cast.
- Initial typecheck found that Nest's `getHttpServer()` is typed at the application interface level, not with a method generic, and TestingModule.setLogger expects a LoggerService rather than `false`. Corrected calls and supplied a ConsoleLogger with empty log levels for test setup. Earlier Jest execution alone had not caught these because ts-jest uses isolated transpilation; the separate typecheck remained enabled and passed after correction.
- Lint caught a numeric comparison with Mongoose's connection-state enum, promise-returning test doubles written as unnecessary async functions, and nested Jest asymmetric matchers carrying `any`. Used `STATES.connected`, explicit resolved promises, and safe unknown/top-level matcher assertions. No lint rules or type checks were disabled.
- Reviewed dependency-loss races after the preliminary integration pass: database operations now recheck connection state when a write/query fails, preserving 503 if disconnection occurs after the initial readiness check. Known Mongo network/selection failures are also mapped to 503 by the filter.
- Full backend audit remains at 19 moderate findings in development-tool dependencies; runtime-only audit reports zero. No forced audit fix, package overrides or unrelated version changes were used.

### Verification actually executed

| Command/check | Result |
| --- | --- |
| Full file reads; `git status --short`; `id`; `docker info`; `docker compose ps`; `ss -ltn`; Node/npm checks | Scope/environment inspected. Docker CLI denied; ports became available after developer action. |
| npm version/engine/peer queries; inspection of installed Throttler/Mongoose declarations | Selected compatible libraries and implemented the documented storage contract. |
| `npm install @nestjs/mongoose@11 mongoose@8.24.11 @nestjs/jwt@11 @nestjs/throttler@6.8.0 ioredis@5 joi@18.3.2 argon2@0.45.2 helmet@8.3.0` in backend | Installed eight planned dependencies, updated independent backend lockfile. |
| Backend `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, `npm run format:check` | Final checks all passed after the corrections above. |
| `npm test` | **7 unit suites / 65 tests passed**. Covers configuration/safe diagnostics, Joi boundaries, service behavior, duplicate errors, unverified/wrong credentials, verified unit branches, session claims/signatures/expiry/replay, cookie/clear-cookie semantics, error/status mapping and Redis failure/TTL semantics. No external services required. |
| `npm run test:e2e` | **1 suite / 14 tests passed with real MongoDB/Redis**. Covers ping/indexes, actual persistence/hash/default selection, concurrent duplicate writes, unverified/invalid signin, malformed/oversized JSON, unknown fields, CORS/Origin/preflight, anonymous session rejection, forwarded-IP resistance, account/IP/global limits, atomic parallel counters with expiry, real revocation TTL/replay, and closed dependency connections returning 503. |
| Backend `npm run start:dev`; HTTP GET `/auth/me` | App booted against real services and returned the expected 401 envelope/security headers. Watch recompilation/restart observed with zero TypeScript errors after source changes. |
| Built `node --env-file-if-exists=.env dist/main.js` with invalid JWT config, unreachable MongoDB and unreachable Redis (separate temporary process environments) | Each exited 1 with one structured `bootstrap_failed` event identifying config field or dependency. Captured output was checked to exclude the deliberately supplied private marker/credentials. |
| Frontend `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check` | Passed after formatting-only updates; no frontend implementation or tests added. |
| Direct MongoDB buildInfo and Redis server/config/ping checks | Confirmed actual versions, connectivity, AOF and noeviction as recorded above. |
| Backend `npm ls --depth=0`, `npm audit --omit=dev --json` | Dependency tree valid; zero runtime dependency audit findings. A separate `npm audit --json` confirmed 19 moderate development-tool findings (exit 1), with no high/critical findings. |
| `docker compose config --quiet`, `git diff --check`, `git check-ignore backend/.env frontend/.env` | Passed; local environment files remain ignored. |

Development smoke processes were stopped; the developer's MongoDB/Redis services were left running. No OTP delivery/consumption, resend endpoint, verification endpoint, full authentication flow, frontend features, Swagger, CI, production deployment, commits or publication were implemented. Next milestone is email verification/SMTP and then the full authentication-flow integration test, only on user request. Outstanding known issues are the existing moderate development-tool audit findings and the planned deferred functionality, not a lack of real dependency connectivity evidence.


## AI-assisted implementation — milestone 3 (2026-11-27)

### User request and inspected baseline
The user requested milestone 3 only, preceded by five review fixes: specific validation-rule codes, schema-owned error fields rather than hardcoded auth fields, structured auth-event logs, consistent Retry-After behavior, and route logging without duplicated endpoint names or untrusted URL data. They then requested Nodemailer/Mailpit email verification, six-digit HMAC-protected OTPs, atomic attempt/consumption semantics, resend cooldown/account/IP limits, SMTP recovery and real full-flow integration tests. They explicitly prohibited frontend work, queues, unnecessary dependencies and commit/push. A later “continue” message continued that same scope.

Read PLAN.md, AGENTS.md and AI.md and inspected the implementation/tests/configuration before edits. MongoDB, Redis and Mailpit ports were already listening; Mailpit readiness succeeded. No new administrator action or permission change was needed. Git still had no commits and the project files were untracked, so copied the non-ignored baseline to a temporary directory before edits. The review artifact compares against that snapshot rather than claiming a HEAD-based Git diff. No local `.env`, node_modules or generated build output was included in the snapshot/diff. Existing user comments in the environment example were preserved.

### Review corrections implemented
1. Joi errors now map to specific required/type/length/email/unknown-field codes. Password minimum/maximum and missing letter/digit/punctuation have separate codes; OTP shape has its own code. The schema provides named pattern codes and static message codes; the pipe whitelists codes instead of returning Joi messages or submitted values. All distinct failures are reported.
2. The pipe derives allowed field names from the declared Joi schema. Unknown/dynamic keys are omitted from response fields. A small `ApiException` marks application-owned error fields; the global filter preserves these and strips field metadata from arbitrary other HttpExceptions. Neither core component lists name/email/password. Tests include an unrelated displayName schema and reflected-field rejection.
3. Added auth account-created/signup/signin/logout/verification/resend outcome logs and email accepted/failed events through Nest Logger. Payloads contain static events and HTTP status only, with no account identifiers, email, password, token, OTP or SMTP exception. Request logs retain safe request IDs, method, status, duration and router template.
4. Both IP and account limits now throw the same `RateLimitException`; the global filter sets a standard Retry-After in rounded-up whole seconds. OTP cooldown and resend quota use the same behavior and return the longer remaining delay if both apply.
5. Request logging reads Express's registered route template at response completion. It never logs original URLs, substituted parameters, queries or unmatched request paths, and has no endpoint-name list. A focused test confirms `/http/:status` rather than the requested value and excludes a private query/path marker.

### Verification implementation and decisions
- Added `core/mail/mail.module.ts` and `mail.service.ts` with a bounded Nodemailer SMTP transport. TLS certificate validation stays enabled, debug/transport logging is disabled, and file/URL content access is disabled. Optional credentials must be configured together. Production requires TLS or required STARTTLS. SMTP acceptance is checked; failure returns 503 EMAIL_DELIVERY_FAILED without raw SMTP details. SMTP is contacted on send, not made a startup prerequisite.
- Added `features/auth/verification-otp.store.ts` for HMAC/key derivation and three focused Lua operations: atomic issuance/cooldown/account quota, atomic verification/attempt counting/single-use consumption, and compare-and-delete cleanup after failed delivery. Codes use crypto.randomInt and zero padding. Redis stores a keyed digest, user ID and attempt count, never the code or plaintext email. HMAC secret must differ from JWT_SECRET.
- Default OTP TTL is 300 seconds and may be shortened, never extended above 300 by configuration. Five wrong attempts lock the issued code. The sixth/correct request cannot escape lockout. Issuance resets attempts and replaces the old digest; a random collision with the currently stored code triggers regeneration.
- Initial signup starts the 60-second cooldown but does not consume the resend budget. Resend reserves at most three issuances per ten-minute account window atomically. Missing and verified accounts receive the same generic responses/account limits without email. IP resend limit defaults to three/ten minutes; verify IP limit defaults to ten/minute, alongside the existing global limit.
- Added `email-verification.service.ts` for lookup, delivery and verification orchestration. Signup persists the unverified account before attempting delivery; it returns success only after SMTP accepts the email. Failed delivery compare-deletes only its own code, retains cooldown/abuse counters and leaves the account recoverable through resend. A failed resend never restores an older code.
- Added POST /auth/verify-email and POST /auth/resend-verification inside the existing AuthController and AuthModule, with typed request contracts and Joi schemas. Both successful endpoints return 204 without issuing a cookie. Signin still requires verified email and a correct password.
- MongoDB verification occurs after Redis consumption; no distributed transaction or queue was added. If the database update fails in between, the code stays consumed and the unverified account recovers with resend after cooldown. This failure window was exercised by closing the real MongoDB connection immediately after real Redis consumption.
- Updated current-stage environment validation/examples, AppModule throttlers, focused tests, README and this record. Filled only the blank local OTP_HMAC_SECRET with a fresh random secret, preserving JWT_SECRET and other local settings; the ignored file remains mode 0600. No secret value was printed or added to the review diff.

### Dependencies and changed areas
Added `nodemailer@10.6.1` and development-only `@types/nodemailer@8.0.2`, after checking package engine metadata and SMTP documentation. Existing framework/tooling versions were retained; no queue, extra transport abstraction, forced audit fix or global install was introduced.

Changed backend constants, config, pipe/filter, rate guard, request logging, auth contracts/schema/controller/module/service, package manifest/lockfile and env example. Added mail and OTP/verification files, a focused OTP store unit suite, real email-verification integration suite and a Mailpit test helper. Updated existing tests to the new contracts. README.md and AI.md describe implemented behavior. Frontend files were compared byte-for-byte with the captured baseline and remained unchanged; PLAN.md, AGENTS.md and Compose were not changed.

### Actual corrections during implementation
- The old filter test initially expected a field from an arbitrary HttpException. Updated it to the intended stripped-field behavior and added trusted-schema/untrusted-field assertions, rather than retaining auth-field coupling.
- ESLint caught unsafe array destructuring after Array.isArray on Redis's untrusted return value; changed to individually typed unknown values with narrowing. A newly added logging test initially referenced an undeclared spy because a scripted insertion did not match formatted source; corrected the declaration. Type/lint checks remained enabled.
- Review of overlapping cooldown/quota behavior found that returning cooldown first could underestimate the next available account attempt. The issuance script now returns the maximum remaining delay; the integration test verifies a delay longer than 60 seconds when the ten-minute account budget is exhausted.
- The initial standalone startup-diagnostic check inspected stdout only and failed its assertion because error logs are emitted to stderr. Corrected the check to inspect combined streams; the application already emitted the correct safe diagnostic. No application logging was weakened.

### Verification actually executed

| Command/check | Observed result |
| --- | --- |
| Instruction/history/source reads, Git status/log, listening-port inspection | Existing project inspected; no HEAD commit; real MongoDB/Redis/Mailpit ports available. |
| Mailpit `/readyz` and local `/api/v1/swagger.json`; Nodemailer npm engine/version metadata and official SMTP/API docs | Readiness succeeded; inspected actual message search/read/delete API and SMTP settings before implementing tests. |
| `npm install nodemailer@10.6.1`; `npm install --save-dev @types/nodemailer@8.0.2` in backend | Installed the planned mail library and types only; backend lockfile updated. |
| Backend `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, `npm run format:check` | Final run passed all checks. |
| Unit tests | **8 suites / 85 tests passed**. Includes previous security/core tests plus specific validation reasons, generic schema field handling, safe route logging, unified Retry-After, independent OTP secrets/SMTP config, crypto zero padding, issuance collision handling, and Redis failure/malformed-result boundaries. |
| Integration tests | **2 suites / 26 tests passed** using real MongoDB, Redis and Mailpit. Full signup → receive code via Mailpit → verify → signin → me → logout → rejected revoked-token replay succeeded without seeding verified accounts or bypassing guards. |
| OTP/infrastructure integration edge cases | Passed expiry, five parallel wrong attempts and lockout, concurrent single-use verification, concurrent resend/cooldown, old-code rejection, account and IP resend limits, verify IP limits, generic missing/verified responses, malformed OTP/unknown fields/Origin checks, SMTP failures during signup and resend with recovery, and MongoDB loss after Redis consumption with recovery. |
| Test isolation/cleanup | Tests use unique MongoDB databases, reserved initially empty Redis DB 15 and unique Mailpit recipients. Only suite-owned keys/databases/message IDs are deleted; no FLUSHDB/FLUSHALL or delete-all-mail operation. Real Redis key deadlines are shortened for expiry/cooldown tests rather than waiting minutes; application policy and authentication remain unchanged. |
| SMTP failure method | A second real application uses an unreachable local SMTP port while retaining real MongoDB/Redis. Normal Mailpit SMTP is used for recovery. No mocked SMTP success, global Mailpit chaos setting or verification bypass was used. |
| MongoDB failure-window method | A test hook closes the actual MongoDB connection immediately after the real atomic consume operation. API returns 503; reconnection and a new mailed code allow activation. |
| Built backend `npm run start:prod` and GET `/auth/me?private=not-for-logs` | Started with local env and real dependencies; anonymous response 401. JSON request log showed `/auth/me` and did not include the query marker. Smoke process stopped afterward. |
| Built backend with a temporarily invalid OTP_HMAC_SECRET in the subprocess environment | Exit 1; combined stdout/stderr contained an INVALID_ENVIRONMENT diagnostic naming OTP_HMAC_SECRET and excluded the private marker. Local secret file was not modified for this failure check. |
| `npm audit --omit=dev --json`, `npm audit --json`, `npm ls nodemailer @types/nodemailer` | Runtime audit: zero. Full audit: existing 19 moderate development-tool findings, no high/critical; audit exits 1 for those findings. Installed versions match the record. |
| `docker compose config --quiet`, `git diff --check`, frontend baseline comparison | Passed. Frontend unchanged; no frontend checks or feature work were claimed for this milestone. |

### Review artifact and limits
`reviews/milestone-3.diff` is generated against the captured pre-milestone working-tree snapshot because there was no commit to diff against. It includes production code, tests, dependency changes and documentation, and excludes itself, local secrets, dependency directories and generated build output. A separate file-change summary accompanies it. Neither Git staging nor commit/push is used to create these artifacts. The generated patch passed `git apply --check --reverse --whitespace=error-all`; actual local JWT/HMAC/SMTP secret values were checked against the artifact without printing them, and none appeared.

Existing development-tool audit findings remain unresolved; no forced version changes were attempted. SMTP acceptance is not a guarantee of final external inbox delivery. Redis consumption and MongoDB update are not transactional together; recovery is explicit and tested via resend. SMTP failure preserves abuse limits, so retry waits for the cooldown. The frontend, Swagger/CI and full deployment remain later milestones. No human review/approval is claimed beyond the user's implementation instructions and continuation message.

## Backend review before frontend (2026-11-27)

The developer requested a full backend review and a report before refactoring. Their new engineering decision is to prefer a mature, compatible library over an unnecessary custom implementation when it makes the code easier to maintain; minimizing dependency count alone is not a goal. Security and the agreed behavior remain requirements. This decision was prompted by custom Redis throttling and OTP Lua code that warrants a simpler alternative review. No refactoring approval or human review of the proposed changes has been given yet.

Reviewed the backend source, tests, configuration and the three project instruction files. Checked the installed NestJS 11.2.12, throttler 6.8.0, ioredis 5.11.1 and reflect-metadata 0.2.2 against the published peer requirements of `@nest-lab/throttler-storage-redis` 1.2.0. Inspected the library's implementation and exercised its published package against an isolated local Redis DB alongside the current storage. Both allowed two of ten concurrent calls with a limit of two; the library increments hit counts during a block while the current storage does not. The isolated comparison removed only its keys. Baseline backend lint and typecheck passed; unit tests passed (8 suites, 85 tests), and integration tests passed (2 suites, 26 tests). These checks did not test a refactored application.

Identified a missing-account resend followed by signup as a recovery gap: a phantom cooldown can block the initial OTP after the user record is created. Proposed making initial issuance independent of prior phantom resend state, with a regression test, while retaining normal resend limits. Considered Redis transactions and MongoDB single-document atomic updates for OTP state; the storage decision remains open pending review. No frontend implementation, dependency installation in the project, commit or push was performed. PLAN.md and AGENTS.md were not changed pending agreement on the review recommendations.

## Backend refactoring and simplification (2026-11-27)

### Developer request and decision
The developer approved the proposed MongoDB OTP design, including the possibility that a rejected resend quota attempt first reserves a 60-second cooldown. They requested the full backend refactor before frontend work: replace custom Redis throttling with `@nest-lab/throttler-storage-redis@1.2.0`, remove all project-owned Lua, use native Redis commands for resend limits, fix the missing-account resend/signup gap, retain the simple config/cookie/filter/Joi boundaries, add working `@/` aliases, test, document and compare code size. They specifically prohibited an OTP TTL index, distributed locks, cron jobs, MongoDB transactions, frontend work and commit/push. The developer chose maintainability and mature libraries over minimizing dependency count.

### Changes and approach
- Replaced the custom throttler Lua/storage with the published Redis storage library and a small error boundary mapping Redis failures to the existing 503 envelope. Reused the managed ioredis connection; global/IP/account limits and Retry-After remain. The library increments hit counts during a block; the previous storage did not. A real Redis integration test exercises concurrent limits and block expiry.
- Moved OTP digest, expiry and failed-attempt count to the user document. `otpDigest` is excluded from default Mongoose selection. No TTL index exists on `otpExpiresAt`. Conditional single-document updates prevent stale attempt increments or SMTP cleanup from changing a newer issue. Successful verification atomically sets `isEmailVerified` and unsets OTP state in the same update. Five wrong attempts, five-minute expiry, HMAC with a separate secret, code replacement, single use and recovery remain.
- Replaced OTP Lua with native Redis `SET NX PX` for account cooldown and `MULTI/EXEC` with `INCR` and `PEXPIRE NX` for the three-resend window. Transaction replies are checked and malformed/error replies fail closed with 503. Missing and verified addresses use the same account limits; initial signup overrides phantom cooldown and does not count against resend quota. A quota rejection may reserve cooldown first, as approved.
- Reduced repeated auth/verification try/catch and database-readiness logic. Preserved the existing AppConfig, strict manual cookie parsing, global exception filter and Joi pipe. Added a small shared database-readiness function used by the two services. Auth success and safe request logs remain; broad auth failure wrappers were removed.
- Applied `@/` imports across production backend source with TypeScript paths, Jest mappings and `module-alias` for compiled watch/production runtime. Added `module-alias` as a runtime dependency and removed unused direct `tsconfig-paths` and `@types/module-alias` development dependencies. No global install, bypass, extra infrastructure, frontend work, commit or push.
- Replaced the old OTP-store unit tests with focused native Redis limit tests; updated the real MongoDB/Redis/Mailpit integration suite for OTP document state, expiry and atomic verification. Added the missing-account resend followed by signup regression and checks that OTP digest is hidden by default and no TTL index exists. Kept the core auth/security tests.

### Observed issues and verification
The first integration run found a quota Retry-After regression: a request made during cooldown reported only the 60-second wait despite a longer quota deadline. The native Redis limit service now checks both deadlines and returns the longer one. The same run had one intermittent 503 in the concurrent duplicate-signup test; an isolated rerun passed and the final full run passed. No cause was established, so this is recorded as an observed intermittent result, not a confirmed fix.

The baseline review counted 1,589 lines of production `backend/src/**/*.ts` excluding `*.spec.ts`. The refactored source has 1,501 lines by the same command, a reduction of 88 lines (about 5.5%). This counts formatting, imports and the new shared helper; it is not a complexity metric. The custom `redis-throttle.storage.ts` and `verification-otp.store.ts` and their old OTP unit test were removed. New production files are `redis-rate-limit.storage.ts`, `resend-limit.service.ts` and `require-database.ts`.

Final executed checks: backend Prettier write/check, ESLint, TypeScript typecheck, Jest unit tests (8 suites, 84 tests), real MongoDB/Redis/Mailpit integration tests (2 suites, 27 tests), Nest build, `npm ls` for the changed dependencies, and runtime-only npm audit (zero reported vulnerabilities) all passed. Development and production start commands both started the app using `@/` imports; an anonymous GET `/auth/me` returned the expected 401 in each mode, and the processes were stopped. No frontend tests were run because frontend code was not changed. Swagger, CI, full Compose deployment and frontend implementation remain later milestones.

After documenting the intermittent duplicate-signup result, the focused real-dependency duplicate-signup test was run five additional times; all five passed. This narrows the observed risk but does not establish the cause of the earlier 503.

A final full `npm audit --json` reported 19 moderate development-tool findings and no high/critical findings (npm audit itself exits nonzero); the runtime-only audit reported zero. No forced dependency changes were applied.

## Limited post-refactor backend review (2026-11-27)

The developer accepted the backend refactor but requested a final, limited review before frontend work: diagnose the intermittent 503 seen once in concurrent signup without exposing sensitive data; check Redis cooldown/quota expiry races, especially `PTTL=-2`; and ensure temporary review diffs will not enter the final repository. No new library, abstraction, frontend implementation, commit or push was requested or performed.

The earlier concurrent-signup failure reported only HTTP statuses `[409, 503]`, so its original error code or failing dependency cannot be recovered. The test now records only allowlisted API error codes and static stage labels (`cooldown_ok/failed`, `smtp_ok/failed`) if an unexpected outcome recurs. It never prints the email, OTP, password, raw response, exception or connection data. Fifteen full integration runs before stage instrumentation and ten full runs afterward all passed. The original 503 did not recur; its source remains unconfirmed. Repetition is not treated as a fix.

A real expiry race was found in `ResendLimitService`: if Redis returned `PTTL=-2` after a cooldown or quota key naturally expired between commands, the service incorrectly returned 503. It now treats `-2` as an elapsed deadline and returns 429 with a conservative positive `Retry-After` for the already rejected request; `PTTL=-1` still fails closed as a missing expiry. A deterministic unit regression covers cooldown expiry, quota expiry during cooldown, and quota expiry after `MULTI/EXEC`.

Temporary `reviews/` artifacts and root `review.diff` were added to `.gitignore`. The two previously staged review files were removed from the index with `git rm --cached` while preserving their local copies. `git ls-files -- reviews review.diff` returned no files, and `git check-ignore -v` confirmed all three paths are ignored. README no longer links to an artifact that will not ship.

Final checks passed: backend ESLint, TypeScript typecheck, unit tests (8 suites, 85 tests), real-dependency integration tests (2 suites, 27 tests), Nest build and Prettier check. The ten traced integration reruns also passed. The limitation is the still-unexplained one-time 503; future recurrence will carry safe code/stage diagnostics in the test failure.

## AI-assisted implementation — milestone 4 (2026-11-27)

### Request and scope
The developer approved the backend and requested frontend implementation only: React/Vite/strict TypeScript, React Router, React Hook Form/Joi, Axios, Context, English/Arabic i18n with RTL, Tailwind/shadcn-style UI, focused tests, real browser flow and documentation. They explicitly prohibited milestone 5, backend changes, commit and push. PLAN.md, AGENTS.md and AI.md were read before implementation; actual backend controller/types/Joi schemas/error codes/filter were inspected. Existing frontend scaffold and local infrastructure ports were inspected. No backend source was changed.

### Implementation and decisions
- Replaced the setup page with signup, signin, email verification, protected home and not-found pages. Auth state distinguishes loading, guest, authenticated and service unavailable. `/auth/me` initializes in-memory state; only `INVALID_SESSION` 401 clears it. Invalid signin credentials stay on the form. Logout clears state after server success or session-specific 401, while dependency failures retain it.
- Added a single `VITE_API_URL` Axios instance with credentials, typed auth contracts, and a response interceptor that preserves successful responses and rejects normalized failures. HTTP status, safe backend codes, field names and numeric `Retry-After` are retained. Unknown codes and network failures have local fallback codes; errors are translated in form components.
- Mirrored the backend Joi rules including ASCII password semantics, normalized email/name, bounded signin password and six-digit string OTP. `confirmPassword` is frontend-only. Signup success leads to verification without login; `EMAIL_DELIVERY_FAILED` leads to recoverable verification. The verification page accepts a manually entered email after direct navigation/refresh, has a resend button and countdown, and uses `Retry-After` after 429.
- Added English and Arabic resources, persisted language selection only, document direction switching, Tailwind 4 and a shadcn-style Radix Slot/CVA Button. Shared layout, password input/checklist and error/field components are used by multiple pages. The UI is responsive and has keyboard-accessible controls and field associations.
- Added Vitest/React Testing Library tests for validation, API normalization, auth initialization/guards and signup form. Test runner and `@/` alias are configured in Vite/TypeScript. README versions and frontend behavior were updated.

### Observed issues and fixes
- Initial Vite config used Vite's `defineConfig`, which rejected Vitest's `test` property; changed to `vitest/config`.
- React Hooks ESLint rules flagged an effect calling a state-setting retry function and a React Hook Form `watch` call; separated the auth hook/context and used `useWatch`, while initialization now performs the request directly inside the effect.
- Initial tests lacked the i18n setup and had an invalid ASCII-letter fixture that still contained ASCII letters; corrected test setup and fixture. Final 13 tests passed after those corrections.
- A first browser script read the page immediately after refresh and reported zero welcome matches before `/auth/me` completed; subsequent checks waited for the actual rendered state. A later unverified-signin attempt hit the real signin IP rate limit; this was a policy response, not a frontend bypass. Browser verification of that branch was retried after the limit window.
- Docker CLI remains inaccessible to this user (`permission denied` on the daemon socket), but MongoDB, Redis and Mailpit were already listening and were used through their local ports. Playwright was installed temporarily without modifying the lockfile for browser verification; it is not an application dependency.

### Verification executed
- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` in `frontend/`: passed after corrections; 4 test files / 13 tests. Vite emitted a non-fatal large-chunk warning (636 kB JS before gzip) due to the combined React/Joi/i18n bundle.
- Real Chromium/Playwright against local frontend/backend plus MongoDB, Redis and Mailpit: signup → email code read from Mailpit → verify → signin → welcome → refresh → Arabic RTL → mobile width/no horizontal overflow → logout → reload on signin passed. English desktop and Arabic desktop/mobile were inspected visually. Wrong credentials remained on signin with the correct localized error.
- A real Redis `CLIENT PAUSE` induced a temporary dependency failure. The browser showed service unavailable on refreshed protected route; after Redis resumed, Retry restored the same session. No data was deleted or auth bypassed.
- Direct-entry verification page and the unverified-signin continuation were checked separately after the signin IP rate-limit window elapsed. A real resend returned 204 with the default countdown; a second resend after a page reload returned 429 with `Retry-After: 60`, a localized rate error and countdown.
- Final frontend typecheck, lint, 13 tests, build, format check and `git diff --check` passed. No backend checks were rerun because backend files were not changed.

## AI-assisted implementation — milestone 5 (2026-11-27)

### Request and reviewed scope
The developer accepted milestone 4 functionally and requested milestone 5 with specific frontend corrections, Swagger, full five-service Docker Compose, basic GitHub Actions CI, complete checks, real SMTP failure recovery in a browser, and a clean-start container smoke test. No new product features, deployment pipeline, commit or push were authorized. PLAN.md, AGENTS.md and AI.md were reread; current frontend/backend contracts, configuration, Docker environment, ports and repository status were inspected before edits. Existing user changes and staged/intent-to-add files were preserved.

### Areas changed and decisions
- Frontend: moved signup/signin/verification forms to `modules/auth/components/`, leaving thin page entries. `AuthContext` now shares one session loader and one `INVALID_SESSION` classifier between initial load, retry and logout. Axios has a 15-second timeout; timeout and transport failures normalize to `NETWORK_ERROR`. Unexpected form/logout/resend failures normalize to a localized generic code. The resend timer uses a wall-clock deadline (also passed in route state after signup), not a decrement-only counter. Added focused tests for timeout, unexpected error and deadline behavior.
- Used route-level `React.lazy` loading after measuring the prior 636 kB JS / 205 kB gzip bundle. The new entry chunk measured 420.67 kB / 137.04 kB gzip; the shared form chunk is 209.81 kB / 66.84 kB gzip and loads only with form routes. No warning limit was raised.
- Backend: added `@nestjs/swagger` metadata for all six auth routes, documented request/success/error envelopes, statuses, cookie scheme and Retry-After. Joi remains the only runtime input validator. Swagger UI is accessible at the native Vite dev origin `/docs` via a local proxy, so browser requests retain the strict frontend Origin and HttpOnly cookie rules. The backend also serves `/docs-json`. Added validated `HOST` configuration with a localhost default and `0.0.0.0` only for the backend container.
- Delivery: added multi-stage Dockerfiles and `.dockerignore` files, a simple `sirv-cli --single` built frontend server, and full Compose with backend/frontend plus existing infrastructure, loopback-only published ports, dependency/health checks and graceful stop periods. Runtime secrets come from ignored `backend/.env`, not images. Compose defaults target local HTTP evaluation; production HTTPS and TLS SMTP requirements remain enforced by backend validation.
- CI: added `.github/workflows/ci.yaml` using Node from `.nvmrc`, independent `npm ci` commands, lint/typecheck/format/unit tests/build for both applications and backend integration tests with real MongoDB, Redis and Mailpit service containers. No deployment job was added.

### Observed issues and fixes
- Swagger's schema types rejected `as const` readonly arrays in nested OpenAPI schemas. `satisfies SchemaObject` kept literal schema types while allowing mutable `required` arrays. The final generated JSON was inspected for all six paths, cookie security and response status lists.
- Browser Swagger UI at the backend's own origin could not satisfy the existing strict POST Origin policy. A Vite development proxy serves the UI and forwards its `/auth` requests under the approved frontend origin; a real Chromium request through that proxy returned 204. The policy itself was not weakened.
- Docker CLI access remained denied by `/var/run/docker.sock` permissions. After `docker compose config --quiet` passed, the developer reported running `sudo docker compose up --build -d`. All six expected localhost ports (frontend, backend, MongoDB, Redis, Mailpit SMTP/UI) then listened and frontend/backend/Mailpit HTTP probes passed. The agent could not inspect `docker compose ps` or build logs directly. A subsequent Swagger metadata correction made the first image stale; the developer reported rebuilding the final source. The served frontend asset hash then matched the final local build and `/auth/me` OpenAPI statuses matched the corrected metadata.
- In the real SMTP recovery browser test, the backend was first started with an unreachable SMTP port. Signup returned 503 and the recovery screen appeared. After restarting against Mailpit and waiting for the real resend cooldown, resend returned 204, Mailpit received a new OTP, and verification reached signin. The script's first signin did not reach home before its navigation timeout; a separate browser retry returned 200 and reached home. The cause of the first wait was not captured, so it is not characterized as a backend or frontend defect.

### Verification executed
- `npm ci` succeeded separately in backend and frontend. Lint, TypeScript typecheck, Prettier check, unit tests and build passed in each app. Backend: 8 unit suites / 85 tests. Frontend: 5 test files / 16 tests. Backend real-dependency integration passed initially (2 suites / 27 tests), then produced one 503 on resend and one 503 on signup during repeat runs. A safe test diagnostic now reports only static stage, allowlisted code, SMTP warning presence and dependency states if either recurs. The suite then passed once and thirty further repeated full runs; the earlier 503 cause remains unconfirmed. No mocked services or auth bypasses were used.
- Real Chromium with the native backend/frontend showed Swagger UI loading without page errors; `POST /auth/resend-verification` through the same-origin Vite proxy returned 204. The OpenAPI JSON listed all six auth paths and the cookie security scheme.
- Real Chromium exercised SMTP connection failure and recovery as described above. The built frontend served natively by `sirv-cli` passed direct `/verify-email` navigation, signin, direct protected `/`, refresh/session persistence and logout. This is a built-app smoke check, not the requested full Docker smoke check.
- `docker compose config --quiet` passed and listed exactly mailpit, mongodb, redis, backend and frontend. After the developer reported starting full Compose, real Chromium against its localhost ports passed direct verification route, signup 201, Mailpit OTP, verify 204, signin 200, direct protected route, refresh, Arabic RTL/mobile overflow check, logout and reload on signin. The agent could not directly inspect container health/build output due socket permissions. After the developer reported the final rebuild, the served asset hash and corrected OpenAPI statuses matched the final source. A second Chromium flow on that final image passed signup 201, refresh of verification page with email and absolute countdown retained (58 seconds after a short wait), Mailpit OTP, verification 204, signin 200, refresh/session persistence and logout. The GitHub Actions workflow was parsed and formatted locally but was not run on GitHub.
- `npm audit --json`: backend 19 moderate findings, zero high/critical; frontend zero. `npm audit --omit=dev --json`: backend runtime zero. No forced dependency upgrades or overrides were made.

## Final review and submission preparation — milestone 6 (2026-11-27)

### Request and review boundary
The developer requested final review only, comparing the implementation with the original assessment as recorded in PLAN.md, checking Swagger in native and full Compose modes, backend/dependency readiness, CI, Vite's fixed port, Docker image/dependency scope, dead code and publication files, then updating README.md and AI.md and running final checks. They prohibited new features, broad refactoring, commit, push and GitHub repository creation. PLAN.md, AGENTS.md and this history were read; repository status, configuration, source, package manifests, documentation and Git-visible files were inspected. No human review or approval of the final changes is claimed.

### Issues found and changes made
- Full Compose previously served Swagger only from backend port 3000. Its POST “Try it out” requests then carried the backend Origin and were rejected by the intentional exact frontend Origin rule. Replaced the built frontend's `sirv-cli` command with a small `sirv` static server that forwards `/docs`, `/docs-json` and `/auth` to the backend. Browser users now open `http://localhost:5173/docs` in native or full Compose mode. The proxy constructs upstream paths under its fixed backend target, including for absolute-form request targets. No backend Origin exception or authentication bypass was introduced; `sirv-cli` was removed and `sirv` became the direct runtime dependency.
- The backend Compose health check previously fetched `/docs-json`, which only showed that the HTTP documentation route was available. Added `GET /health/ready`, which pings MongoDB and Redis through the existing connections and returns the existing 503 error envelope on failure. The Compose backend check now calls that route. Real-dependency E2E assertions cover healthy, disconnected Redis and closed MongoDB states.
- CI previously checked MongoDB and Redis by TCP connection. The service containers now have Docker health checks using MongoDB `ping`, Redis `PONG` and Mailpit `readyz`; GitHub Actions waits for those health states before starting the job steps. No GitHub-hosted run has yet occurred.
- Reworked the start of README into a fresh-checkout Quick Start with secrets, native and full Compose commands, Mailpit, Swagger, readiness and test commands. Documented the correct Swagger URL and why backend-origin POST attempts receive 403. The Vite script already used `--strictPort`, and full Compose already published host port 5173; no change was needed there.

### Verification executed and limits
- Backend lint, typecheck, Prettier check, 8 unit suites/85 tests, real-dependency E2E 2 suites/27 tests, and build passed. Frontend `npm ci`, lint, typecheck, Prettier check, 5 test files/16 tests, and build passed after the dependency change. The E2E suite includes the actual emailed OTP and complete signup → verify → signin → me → logout → revoked replay flow.
- `docker compose config --quiet` passed and listed exactly five services. A local native production backend on port 3001 and the new built frontend server on port 5174 served `/health/ready` (200), proxied `/docs` and `/docs-json` (200) and a direct SPA route (200). Chromium rendered “Swagger UI” and “Try it out”. A POST through the frontend proxy returned 204 with the configured frontend Origin and 403 with a foreign Origin. These checks used the existing live MongoDB, Redis and Mailpit and separate temporary application processes, which were stopped after testing.
- Git-visible files were scanned for obvious secret markers, personal addresses, debug logs, TODO/FIXME, forbidden type suppressions and temporary artifacts; no matches requiring removal were found. `.env` files, `reviews/`, `review.diff`, build outputs and dependencies remain ignored. `git diff --check` and `git diff --cached --check` passed. Dependency trees were valid.
- Current npm audits: backend runtime zero findings; backend full audit 19 moderate development-tool findings and no high/critical; frontend zero. No forced audit fixes or unrelated dependency upgrades were used. The switch from `sirv-cli` to direct `sirv` removes the CLI's runtime support packages. Exact Docker image sizes could not be measured because this user still cannot access the Docker daemon socket. The already running full Compose uses images built before this milestone; no final-image rebuild or container smoke test of these milestone-6 changes is claimed. GitHub Actions has not run on GitHub. The previously observed intermittent 503 remains unexplained despite the current passing E2E suite; this review did not identify a cause or claim a fix.

## Post-publication documentation cleanup (2026-11-27)

The developer reported that the repository had been published and all GitHub Actions CI steps had passed, then requested a documentation-only cleanup without code, dependency, architecture or test changes, and without a commit or push before their review. The public [repository](https://github.com/Usama-A-Gouda/full-stack-auth) is on `main`. The supplied [CI run](https://github.com/Usama-A-Gouda/full-stack-auth/actions/runs/46060432396) reports **Success** for the `checks` job on commit `7432a12`. Its public page shows one non-failing warning about the Node.js 20 runtime used by `actions/checkout@v4` and `actions/setup-node@v4`; this is not recorded as a failed check. The agent did not rerun hosted CI or inspect private job logs.

The README was reorganized around separate Docker and native-development instructions. Docker setup no longer asks for local npm installation. Secret setup now asks the developer to generate two independent values without printing or committing them. The README gains a CI badge, a short API/architecture/security overview, local test instructions and current limitations. Repeated milestone-by-milestone implementation history was removed from the README and remains in this file unchanged. The intermittent 503, 19 moderate backend development-tool audit findings, Mailpit/local-HTTP deployment boundary and unmeasured Docker image sizes remain documented. No application code, dependencies, architecture, tests, workflow, commit or remote content was changed in this documentation turn.

Documentation verification: the public repository and run pages were read; `git diff --check` passed; only README.md and AI.md are modified. README.md passed Prettier after formatting. AI.md's full-file Prettier check fails on formatting already present in the published version (including historical tables and heading spacing); the historical record was left intact rather than generating an unrelated whole-file formatting diff. No application tests were rerun for this documentation-only update.
