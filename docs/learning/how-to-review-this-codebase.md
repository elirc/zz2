# How To Review This Codebase

Review backend-heavy changes in this order:

1. Does the change put business logic in the right layer?
2. Is validation explicit and close to the API boundary?
3. Is authorization enforced server-side?
4. Are workflow transitions legal and audited?
5. Are reporting or list queries indexed and scoped well?
6. Are tests protecting the risky behavior?

A strong review focuses on behavior, safety, and change impact, not just code style.

## The checklist applied to the current code

Each item below is a real answer to one of the six questions, with the line that answers it.

1. **Layering.** Mostly right: routes are thin and services own rules. Exception: `/api/lookups` queries Prisma directly in the route (`src/app/api/lookups/route.ts:10-53`).
2. **Validation.** Zod schemas sit at the route boundary (`src/server/modules/tickets/schemas.ts:28-78`). Ids are only `min(1)` strings, so a bad `requesterId` or `queueId` surfaces as a Prisma error and a 500.
3. **Authorization.** Present in every service call, but two gaps: the list `queueId` filter overrides membership (`src/server/repositories/prisma/prisma-ticket-repository.ts:118-119`), and `escalationReason` can create an escalation without `tickets:escalate` (`src/server/modules/tickets/service.ts:116-121`, `:244-251`).
4. **Transitions and audit.** Transitions are table-driven (`src/server/modules/tickets/workflow.ts:4-12`) and every change writes audit rows in the same transaction (`prisma-ticket-repository.ts:327-338`). `escalatedAt` and `resolvedAt` are overwritten on unrelated edits (`service.ts:218`, `:220`).
5. **Queries.** List queries have supporting composite indexes (`prisma/schema.prisma:205-208`); free-text search uses `contains` without a trigram index.
6. **Tests.** Service tests use fakes that always return the same ticket (`src/server/modules/tickets/service.test.ts:95-128`), so they verify permission branches but not computed changes.

## Exercises

1. **Goal:** review a real change. **Check:** treat `generateTicketReference` (`service.ts:20-26`) as if it were a new PR replacing a timestamp-based reference (its comment at `:21-24` describes the old behavior) and answer the six questions in one sentence each.
2. **Goal:** practice question 3. **Check:** find every place `accessibleQueueIds` is computed and confirm whether each consumer intersects client filters with it.