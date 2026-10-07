# Support Operations Platform

A production-style customer support ticketing system built to practice backend-heavy product engineering with Next.js 16, TypeScript, PostgreSQL, Prisma 6, Zod, React Query, and REST APIs (`package.json:2`, `:19-28`).

## What this project emphasizes

- domain modeling for workflow-heavy systems (`prisma/schema.prisma`, 15 models)
- explicit auth and role-based permissions (`src/server/policies/permissions.ts`)
- queue ownership and visibility (`QueueMembership`, `assertQueueAccess`)
- centralized ticket workflow logic (`src/server/modules/tickets/service.ts`, `workflow.ts`)
- SLA and escalation handling (`src/server/modules/shared/sla-engine.ts`)
- audit/history modeling (`AuditLog` rows written in the same transaction as each change)
- reporting and operational dashboards (`src/server/repositories/prisma/prisma-dashboard-repository.ts`)
- reviewable service/repository boundaries (`src/server/app-services.ts` wires concrete repositories into services)

## Tech stack

Next.js App Router, React 19, TypeScript, PostgreSQL, Prisma, Tailwind CSS 4, Zod, React Query, Vitest (jsdom environment, `vitest.config.ts:6`), `jose` for signed session tokens, `bcryptjs` for password hashes.

## Getting started

1. Create `.env` with `DATABASE_URL` and `AUTH_SECRET`. There is no `.env.example` in this clone. If `AUTH_SECRET` is unset the app silently signs sessions with the hard-coded string `local-dev-auth-secret-change-me` (`src/lib/env.ts:1`, `:8`); never deploy without setting it.
2. Start PostgreSQL with `docker compose up -d` (`docker-compose.yml`).
3. Install dependencies with `npm install`.
4. Run `npm run db:generate` (or `npx prisma generate`).
5. Run `npm run db:push` (or `npx prisma db push`); there is no migrations folder.
6. Seed demo data with `npm run db:seed`. The seed deletes existing rows first (for example `prisma/seed.ts:18`).
7. Start the app with `npm run dev`.

Other scripts: `npm run lint`, `npm run typecheck` (`tsc --noEmit`), `npm test` (`vitest run`) (`package.json:9-11`).

## Demo accounts

All seeded users use the password `Password123!` (`prisma/seed.ts:6`).

| Email | Role |
|---|---|
| `agent@support.local` | `support_agent` |
| `lead@support.local` | `support_lead` |
| `manager@support.local` | `support_manager` |
| `observer@support.local` | `observer` |

The schema and permission map also define `customer_portal_user` (`prisma/schema.prisma:15`, `src/server/policies/permissions.ts:50`), but no such user is seeded and no portal UI exists.

## Docs

- Architecture: `docs/architecture` (start with `README.md`, then `data-flow.md` and `auth-permissions.md`)
- Learning guide: `docs/learning`
- AI workflow guide: `docs/ai-workflows`

## Current status

The codebase was built in staged, PR-like slices (see `docs/learning/pr-slices.md`). What exists today: login, dashboard, ticket list and detail with updates and comments, queue overview, a lookups endpoint, an upload-intent stub, and two job functions that only log to the console. Saved views, ticket links and merges exist in the schema but have no API.
</content>
