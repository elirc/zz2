# Architecture Docs

This folder explains how the support ticketing system is structured and why key technical decisions were made.

## Current direction

- Product: single-company customer support ticketing platform
- Stack: Next.js, React, TypeScript, Node.js, PostgreSQL, Prisma, Tailwind, Zod, React Query, REST APIs
- Architecture goal: backend-heavy, explicit business rules, clear module boundaries, production-style maintainability

## Reading order

1. `major-decisions.md`
2. `domain-model.md`
3. `database-design.md`
4. `auth-permissions.md`
5. `queue-and-sla-design.md`
6. `data-flow.md`
7. `frontend-backend-structure.md`
8. `testing-strategy.md`
9. `future-risks.md`

## Initial architectural focus

The first build slices optimize for:

- explicit domain modeling
- reviewable authorization
- centralized workflow logic
- service-layer backend design
- auditability
- incremental feature delivery in PR-sized chunks

## What the code looks like today

- 10 REST route files under `src/app/api` (auth login/logout/session, dashboard, lookups, queues, tickets list/create, ticket detail/update, comments, uploads).
- Services wired once in `src/server/app-services.ts:11-19`; each service receives repository interfaces, which is what lets `src/server/modules/tickets/service.test.ts` run with fakes.
- Every route wraps its body in `withRouteHandler` (`src/server/api/route-helpers.ts:6-40`) and resolves the user before parsing input.

## Confirmed findings to read about first

- Hard-coded fallback JWT secret (`src/lib/env.ts:1`, `:8`) — `auth-permissions.md`.
- Client `queueId` filter overrides membership scope in ticket lists (`src/server/repositories/prisma/prisma-ticket-repository.ts:118-119`) — `auth-permissions.md`.
- Escalation rows created without `tickets:escalate` when a ticket is already escalated (`src/server/modules/tickets/service.ts:116-121`, `:244-251`) — `auth-permissions.md`.
- SLA deadlines recomputed from `createdAt` on every change; pauses not accumulated (`src/server/modules/shared/sla-engine.ts:84-105`) — `queue-and-sla-design.md`.

## Exercise

**Goal:** verify the reading order still fits. **Check:** after reading the nine docs above, list every source file they cite; you should have touched `permissions.ts`, `service.ts`, `workflow.ts`, `sla-engine.ts`, `prisma-ticket-repository.ts`, `session.ts`, `current-user.ts` and `route-helpers.ts` at least once.
