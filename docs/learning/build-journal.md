# Build Journal

## 2026-04-07

- Initialized the documentation structure for architecture, learning, and AI workflows.
- Chose a modular monolith with domain-oriented service layers as the core backend architecture.
- Scaffolded the Next.js application and expanded the dependency set for Prisma, Zod, React Query, auth/session handling, and tests.
- Designed and implemented the Prisma schema for tickets, queues, requesters, comments, SLA snapshots, escalations, audit logs, tags, and saved views.
- Implemented signed-cookie auth, seeded internal users, queue-scoped RBAC, and route-level current-user resolution.
- Built REST endpoints for auth, dashboard, queues, ticket listing, ticket detail, ticket updates, comments, and lookup data.
- Added mocked notification contracts, SLA monitor/support summary job design, and an upload-intent API for attachment workflows.
- Built authenticated internal UI routes for dashboard, tickets, ticket detail, queues, and login.
- Added focused tests for workflow logic, SLA semantics, and service-level permission behavior.
- Verified the repo with `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.

## Reconciling the journal with the code in this clone

- "Implemented signed-cookie auth": true (`src/server/auth/session.ts:13-37`), with a hard-coded fallback secret when `AUTH_SECRET` is unset (`src/lib/env.ts:1`, `:8`) that the journal does not mention.
- "Queue-scoped RBAC": true for detail reads and writes (`src/server/modules/tickets/service.ts:50`, `:56`, `:113`), but the list endpoint lets a client `queueId` replace the scope (`src/server/repositories/prisma/prisma-ticket-repository.ts:118-119`).
- "Upload-intent API for attachment workflows": the intent exists (`src/server/uploads/service.ts:6-17`); the URL it returns is not served by any route.
- "Verified the repo with `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`": recorded as done on 2026-04-07; no build or test output is committed, so re-run these yourself before relying on it.
- Saved views, ticket links and merges were modeled but not exposed (`prisma/schema.prisma:332-357`).

### Exercise

**Goal:** extend the journal honestly. **Check:** add a dated entry listing the four confirmed gaps from `docs/architecture/auth-permissions.md` with the file and line for each, phrased as follow-up work.
