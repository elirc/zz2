# File Reading Order

Read in this order. Each stop names what to look for and one check to do before moving on. Line numbers refer to this clone.

1. `docs/architecture/major-decisions.md` — the "why" behind the layering. **Check:** name the three layers a ticket update passes through.
2. `prisma/schema.prisma` — 15 models; focus on `Ticket` (`:172-209`), `SlaSnapshot` (`:276-295`), `AuditLog` (`:314-330`). **Check:** list the four `Ticket` indexes (`:205-208`) and the query each serves.
3. `src/server/domain/support.ts` — shared enums and DTO types (`:3-211`). **Check:** confirm the literal arrays match the Prisma enums.
4. `src/lib/env.ts` and `src/server/auth/session.ts` — JWT signing and the fallback secret (`env.ts:1`, `:8`; `session.ts:13-64`). **Check:** explain why a missing `AUTH_SECRET` is a security bug, not a config inconvenience.
5. `src/server/auth/current-user.ts` and `require-api-user.ts` — the user is reloaded from the database on every request (`current-user.ts:10-30`). **Check:** predict what happens to an open session when the user is deactivated.
6. `src/server/policies/permissions.ts` — role map (`:16-51`) and queue scope (`:66-81`). **Check:** build the role × permission grid.
7. `src/server/modules/tickets/schemas.ts` — query/create/update/comment schemas (`:28-78`). **Check:** find the field that lets a caller request an escalation reason without a status change (`escalationReason`, `:68`).
8. `src/server/modules/tickets/workflow.ts` — transition table and helpers (`:4-51`). **Check:** count the edges (24).
9. `src/server/modules/shared/sla-engine.ts` — pure SLA computation (`:84-105`). **Check:** say which status pauses which clock.
10. `src/server/modules/tickets/service.ts` — the workflow orchestrator (`:34-305`). **Check:** list every permission check in `updateTicket` and the condition under which each runs.
11. `src/server/repositories/prisma/prisma-ticket-repository.ts` — query building and transactions (`:114-134`, `:256-339`). **Check:** spot the spread order in `buildWhere` that lets `queueId` override membership scope (`:118-119`).
12. `src/app/api/tickets/*` — thin route handlers. **Check:** confirm each calls `requireApiUser()` before parsing the body.
13. `src/features/tickets/tickets-screen.tsx` and `ticket-detail-screen.tsx` — React Query screens. **Check:** find where a failed mutation's message is displayed and compare it to what `fetchJson` extracts (`src/lib/fetcher.ts:11-15`).