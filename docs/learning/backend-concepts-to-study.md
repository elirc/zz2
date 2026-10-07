# Backend Concepts To Study

Each concept is paired with where it appears (or is missing) in this codebase.

| Concept | Where to study it here |
|---|---|
| aggregate boundaries | `Ticket` as the aggregate root; all child writes go through `TicketService` (`src/server/modules/tickets/service.ts`) |
| service vs repository responsibilities | `TicketService` decides; `PrismaTicketRepository` persists (`src/server/repositories/prisma/prisma-ticket-repository.ts:256-339`) |
| policy-based authorization | `src/server/policies/permissions.ts:16-81` |
| transactional workflow logic | one `$transaction` per update (`prisma-ticket-repository.ts:257`); reads before it are not inside |
| append-only audit history | one `AuditLog` row per changed field (`service.ts:152-216`) |
| SLA deadline modeling | `src/server/modules/shared/sla-engine.ts:84-105`; note what it does not model (pause accumulation) |
| queue-based visibility | `canAccessQueue` (`permissions.ts:66-72`) and the scope merge in `buildWhere` (`prisma-ticket-repository.ts:114-134`) |
| async job idempotency | missing: `src/server/jobs/*.ts` log every time they run |
| integration-style testing | missing: all tests use fakes or stubs |
| auth session invalidation | user reload per request (`src/server/auth/current-user.ts:17-21`); no token revocation on logout |
| transactional write boundaries | reload after commit (`prisma-ticket-repository.ts:341-347`) |
| read-model tradeoffs for dashboards | `src/server/repositories/prisma/prisma-dashboard-repository.ts` |

## Exercise

**Goal:** turn a concept into code. **Check:** pick "async job idempotency" and write the table or column you would add so `runSlaMonitorJob` notifies once per ticket per health change, and the query that checks it.