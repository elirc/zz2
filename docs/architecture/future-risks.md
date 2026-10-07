# Future Risks

## Known risk areas

- permission drift between UI assumptions and backend policy rules
- workflow complexity growing faster than the current state model
- reporting queries becoming expensive without read-model tuning
- SLA semantics changing once real business rules are introduced
- attachment storage and security
- notification delivery and idempotency
- audit volume growth

## Mitigation approach

- centralize policies and state transitions (already done in `src/server/policies/permissions.ts` and `src/server/modules/tickets/workflow.ts`)
- keep dashboard queries isolated and reviewable (`src/server/repositories/prisma/prisma-dashboard-repository.ts`)
- document decisions as they are made
- write tests around operationally risky behaviors

## Current known gaps (confirmed in code)

- **Attachments**: `/api/uploads` returns an upload intent with a local `PUT` URL (`src/server/uploads/service.ts:6-17`), but nothing serves that URL, stores a file, or creates an `Attachment` row; the intent is not tied to a ticket the caller can see (`src/app/api/uploads/route.ts:8-17`).
- **Jobs and notifications**: console-only (`src/server/notifications/notification-service.ts:36-56`); no scheduler calls `runSlaMonitorJob` or `runSupportSummaryJob`.
- **Saved views, ticket links, merges**: in the schema (`prisma/schema.prisma:332-357`, `:187`, `:194-195`) with no API.
- **Auth**: signed-cookie JWT with a hard-coded fallback secret (`src/lib/env.ts:1`, `:8`); no rate limiting on login; logout does not revoke the token.
- **SLA semantics**: deadlines recomputed from `createdAt` with the current priority; pauses not accumulated; stored health only refreshed when a ticket is touched (see `queue-and-sla-design.md`).
- **Queue visibility enum** is stored but never enforced.

## Risks that will bite first as the product grows

1. **Scope bugs in list endpoints.** The `queueId` filter already overrides membership scope (`src/server/repositories/prisma/prisma-ticket-repository.ts:118-119`). Every new filter added to `buildWhere` must be reviewed for the same pattern.
2. **Portal users.** The `customer_portal_user` role exists but ticket detail is not filtered by comment visibility (`src/server/repositories/prisma/helpers.ts:222-224`). Building a portal on top of today's `getTicket` would leak internal notes.
3. **Audit volume and usefulness.** One `AuditLog` row per changed field (`src/server/modules/tickets/service.ts:152-216`) is queryable but grows quickly, and description edits record no content (`:163-172`).
4. **Dashboard cost.** Review `prisma-dashboard-repository.ts` before the ticket table grows; any query that loads ticket rows to count them in memory will degrade linearly.

## Exercises

1. **Goal:** turn one gap into a plan. **Check:** for the upload flow, write the three missing pieces (storage write route, `Attachment` row creation tied to an accessible ticket, signed download) and the permission each one needs.
2. **Goal:** guard against scope regressions. **Check:** propose a helper `scopedTicketWhere(actor, filters)` that always intersects client filters with `actor.queueIds`, and list every call site that should use it (`listTickets`, dashboard, queue summaries).
</content>
