# Echelonify — Next.js v1 foundation

A Next.js 16 application for the Echelonify evaluation business. This is the
foundation for v1: public marketing surfaces, standalone expert accounts, an
expert portal and an admin operations area backed by Supabase Postgres (`pg`).

The original Vite marketing site remains in the repository root and is
untouched. This app lives in `web/` and is intended to replace it once the
portal ships.

## Run locally

Use Node 22+ and Bun:

```bash
cd web
bun install
cp .env.example .env.local   # set POSTGRES_URL / POSTGRES_URL_NON_POOLING
bun run dev                  # http://127.0.0.1:3000
bun run typecheck
bun run test
bun run build
```

`bun run test` uses Node's built-in test runner against in-memory PostgreSQL
(`@electric-sql/pglite`), so no external Postgres server is required to run the
test suite. The suites cover password hashing, sign-in rules, session lifecycle
and expiry, redirect sanitising, rate limiting, migrations, route/task
permissions, expert status transitions and submission review transitions.

On first database connection, the schema is migrated and seeded automatically
against the Postgres instance configured by `POSTGRES_URL` / `DATABASE_URL`
(preferring `POSTGRES_URL_NON_POOLING` for migrations). `bun run db:reset` drops
those tables so the next request recreates and seeds them.

The dev server keeps the database connection in a global, so restart it after a
schema change (the migration runs when the connection opens).

## Seeded accounts

| Role   | Email                    | Password            | Status  |
| ------ | ------------------------ | ------------------- | ------- |
| Admin  | `admin@echelonify.test`  | `echelonify-admin`  | Active  |
| Expert | `expert@echelonify.test` | `echelonify-expert` | Active  |
| Expert | `pending@echelonify.test`| `echelonify-pending`| Pending |

The seed also includes two synthetic projects with nine rubric criteria, three
tasks (assigned, unassigned and submitted) and one submission in the review
queue.

These credentials are for local development only and are not rendered anywhere
in the app — this table and `src/lib/db.ts` are the only record of them.
Replace or remove the seeded users before any shared deployment.

## Routes

Public:

- `/` — company homepage
- `/experts` — evaluator recruitment page
- `/apply` — standalone account + expert application (creates a pending user)
- `/signin` — shared sign-in for experts and admins

Expert portal (active experts only):

- `/portal` — assigned work, review states and approved earnings
- `/portal/tasks` — open tasks to apply for, plus the tasks assigned to you
- `/portal/tasks/[id]` — task brief, rubric, its tests and a submission per test

Admin (admins only):

- `/admin` — pipeline counts, pending applications, review queue
- `/admin/experts` — approve, reject, suspend or reactivate experts
- `/admin/projects` — create, edit, archive or delete empty projects
- `/admin/projects/[id]` — the project's rubric criteria and its tasks
- `/admin/tasks` — create tasks, review expert applications, assign, reassign or
  release work
- `/admin/submissions` — approve or request changes, with reviewer identity and
  earlier submissions

## Architecture

- **Next.js 16 App Router** with server components and server actions.
- **Standalone auth**: email + password, PBKDF2-SHA256 (210k iterations),
  opaque session tokens stored hashed in SQLite and delivered in an HttpOnly,
  SameSite=Lax cookie. No Freebuff sign-in. Unknown emails still pay the PBKDF2
  cost so sign-in timing does not reveal whether an account exists.
- **Rate limiting**: fixed 10-minute window, 10 attempts per IP+email on
  sign-in (cleared on success) and 5 applications per IP per hour, stored in
  SQLite so a restart does not reset the counters.
- **Authorization**: layouts guard every portal/admin route, every mutating
  server action re-checks the role and resource ownership, and the rules live in
  `src/lib/permissions.ts` where they are unit-tested.
- **Post-sign-in redirects**: `/signin?next=` accepts only known internal
  prefixes (`src/lib/redirects.ts`), which also defeats `//host` and `/\host`.
- **Project catalog**: `src/lib/catalog.ts` owns project and rubric-criterion
  rules (field limits, criterion codes, weights, guarded deletes) so the server
  actions stay thin and the rules are unit-tested.
- **Postgres (`pg`)** with connection pooling (`POSTGRES_URL`,
  `POSTGRES_URL_NON_POOLING`, or `DATABASE_URL` for Supabase Postgres on Vercel)
  and versioned migrations (`src/lib/migrations.ts`, `schema_migrations` table);
  the app never relies on `CREATE TABLE IF NOT EXISTS` alone to evolve a database.
- **Seed data** is synthetic; no client-derived information is used.

### Data model

`users` → `expert_profiles`, `sessions`; `projects` → `tasks` → `task_tests` →
`submissions`, plus `rubric_criteria` on projects, `task_applications` between
tasks and their assignees, and `submission_revisions`, `status_events`,
`rate_limits` and `schema_migrations`. A task holds one or more tests, and one
submission belongs to exactly one test.

Expert states: `pending → active | rejected`, `active → suspended`,
`suspended → active | rejected`, `rejected → active`. Only active accounts can
sign in; leaving `active` revokes every session.

Task states: `unassigned ⇄ assigned → submitted → approved`. The task status is
derived from its tests: any test awaiting review keeps the task in `submitted`,
and the task is `approved` only when every test is approved. A test returned for
changes leaves the task `assigned` so it can be resubmitted.

Submission review is enforced in `src/lib/review.ts`: any test submission that
is still `submitted` and whose expert is still the task assignee can be
reviewed. The guarded update and the task-status recalculation run in one
transaction, and a replayed or already-reviewed decision is rejected instead of
overwriting the recorded outcome. Every review records `reviewed_by` and writes
`status_events` rows for the submission and, when it changes, the task; expert
and assignment changes write their own events. A resubmission archives the
previous summary, hours and note in `submission_revisions` before overwriting
the live test submission.

Unassigned tasks in an active project appear in `/portal/tasks`. An expert
applies once per task, and only an admin approval in `src/lib/applications.ts`
sets the assignee and moves the task to `assigned`; approving refuses if the
task was taken meanwhile or the applicant is no longer active, and declines the
other pending applications. Admins can still assign directly, which declines
pending applications too. Until the task is assigned to them, an expert sees
the brief and rubric but has no submission form.

Suspended experts keep any work already in the review queue: the submission was
made while the account was active, and the reviewer records the decision. They
cannot submit anything new because their sessions are revoked.

## Known limitations

This foundation is local-first and deliberately not yet production-ready:

- `node:sqlite`, Node crypto/Buffer calls and `node:fs` are not Cloudflare
  Workers compatible. See the deployment plan below.
- No email verification, password reset, invitations or notifications.
- No CSRF token beyond SameSite cookies and Next.js server-action origin
  checks, and no per-account lockout (rate limiting is per IP+email window).
- Auth, permission, migration and workflow rules are unit-tested
  (`bun run test`), but there are no end-to-end browser tests or tests against
  the D1-backed data layer yet.
- No file uploads, bulk assignment, expert profile editing, payout statements
  or payment rails.
- Approved earnings are rounded to whole cents at aggregate time; there is no
  ledger, so `expert_profiles.rate_cents` remains an expert's stated rate rather
  than an enforced rate card.
- Marketing content is a condensed port, not yet at parity with the Vite site,
  and still contains product claims (weekly payouts, NDA, pricing) that the
  platform does not implement.

## Deployment plan (D1)

Publishing on Freebuff Sites needs the following, in order:

1. **Data access.** Replace `node:sqlite` in `src/lib/db.ts` with the D1 binding
   (`env.DB`) behind the same query functions, and drop the filesystem setup.
2. **Migrations.** Port `src/lib/migrations.ts` to D1 migrations and run them per
   environment; `schema_migrations` stays the source of truth.
3. **Crypto.** Replace `node:crypto` with Web Crypto (`subtle.digest`,
   `getRandomValues`, `randomUUID`) and the `Buffer` base64 helpers in
   `password.ts`. Workers caps PBKDF2 at 100k iterations, so lower the parameter
   and rehash on next sign-in.
4. **Uploads.** Add R2 for submission files when Phase 1 introduces them.
5. **Session cookie.** Use a `__Host-` cookie name in production; the session and
   rate-limit tables move with the database.
6. **Verification.** Run `wrangler dev` with local bindings, then repeat the
   sign-in, role-redirect, review and rate-limit checks before publishing.

Nothing is deployed today; the Vite bundle at the repository root is unrelated.

## v1 plan

**Phase 0 — Foundation (done)**

Next.js app, design system, public pages, standalone auth, migrations and seed,
expert portal, admin approvals, task assignment, submissions and review,
reviewer identity and status history.

**Phase 1 — Workflow depth (in progress)**

Project CRUD and rubric/criteria authoring are implemented under
`/admin/projects`, and the rubric appears on the expert task page. Experts now
apply for open tasks and admins approve or decline those applications before
work is assigned. Tasks carry multiple tests, each with its own submission and
review. Still to do: bulk assignment, expert profile editing, application detail
beyond the task list, submission file uploads, audit export and email
notifications (application received/approved, task assigned, review completed).

**Phase 2 — Money**

Rate cards by domain/seniority, time approval, payout periods and statements,
CSV export, then Stripe Connect for actual transfers (KYC/tax handled by the
provider).

**Phase 3 — Production hardening**

D1 + R2 migration, password reset and email verification, stronger rate limiting
and lockout, observability, integration tests against D1, accessibility pass,
deployment through the OpenNext adapter.

**Phase 4 — Marketing parity**

Port the full existing homepage and evaluator page, including the synthetic
sample task, into the Next.js app and retire the Vite build.

## Definition of done for v1

An applicant can create an account, be approved, sign in, receive an assigned
task, submit findings and hours, and be paid through a recorded payout — with
an admin able to audit every state change. Public pages reflect the delivered
service, and authorization is enforced server-side at every boundary.
