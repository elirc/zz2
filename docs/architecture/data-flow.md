# Data Flow

This file describes how requests actually move through the code. Line numbers refer to this clone.

## Request path as implemented

1. A client screen calls `fetchJson()` (`src/lib/fetcher.ts:1-19`) through React Query in `src/features/*`.
2. The route handler in `src/app/api/**/route.ts` wraps everything in `withRouteHandler()` (`src/server/api/route-helpers.ts:6-40`).
3. The route resolves the user with `requireApiUser()` **first**, then reads and validates the body with Zod (for example `src/app/api/tickets/[ticketId]/route.ts:27-30`). Unauthenticated requests therefore get 401 before any parsing.
4. The route calls a service from `src/server/app-services.ts:16-19`, which wires Prisma repositories into `AuthService`, `TicketService`, `QueueService` and `DashboardService`.
5. The service checks permissions and queue scope (`src/server/policies/permissions.ts`), applies workflow rules (`src/server/modules/tickets/workflow.ts`), and recomputes the SLA snapshot (`src/server/modules/shared/sla-engine.ts:84-105`).
6. The repository runs one Prisma transaction for the row change, tag replacement, SLA upsert, optional escalation row and audit rows (`src/server/repositories/prisma/prisma-ticket-repository.ts:256-339`), then reloads the full detail outside the transaction (`:341-347`).
7. `withRouteHandler` returns the result as JSON with status 200 (`route-helpers.ts:8-9`). Errors become `{ error, issues }` 400 for Zod (`:11-19`), `{ error, code }` with the `AppError` status (`:21-29`), or a logged 500 (`:31-38`).
8. The client invalidates or refetches the affected React Query keys.

Two deviations from the original "intended path": there is no typed API client (just `fetchJson`), and `/api/lookups` queries Prisma directly from the route (`src/app/api/lookups/route.ts:10-53`) instead of going through a service.

## Error contract mismatch

`fetchJson` reads `errorBody.error ?? errorBody.message` (`src/lib/fetcher.ts:11-15`). For Zod failures the server sends `error: "Validation failed"` with details under `issues` (`route-helpers.ts:14-15`), so the UI can only show "Validation failed" and never the field errors.

## Example mutation: ticket update

1. `src/features/tickets/ticket-detail-screen.tsx` submits the edit form.
2. `PATCH /api/tickets/[ticketId]` (`src/app/api/tickets/[ticketId]/route.ts:20-34`): user, params, `updateTicketSchema` (`src/server/modules/tickets/schemas.ts:59-73`).
3. `TicketService.updateTicket` (`src/server/modules/tickets/service.ts:93-254`):
   - permission and queue checks (`:94-121`);
   - `assertValidStatusTransition` when a status is sent (`:123-125`; table at `workflow.ts:4-12`);
   - loads the target queue's SLA policy (`:130-138`);
   - builds a `changes` object and one audit entry per changed field (`:140-216`); description changes are audited as `"updated" → "updated"` so the old text is not kept (`:163-172`);
   - recomputes `resolvedAt`, `closedAt`, `escalatedAt` (`:218-225`);
   - recomputes the whole SLA snapshot from `createdAt` and the *new* priority (`:227-235`);
   - decides whether to create an escalation (`:237-251`).
4. `PrismaTicketRepository.updateTicket` writes everything in one transaction (`prisma-ticket-repository.ts:256-339`).
5. Returns 200 with the reloaded `TicketDetail`.

## Async workflow design in code

- `src/server/notifications/notification-service.ts:28-56`: a `NotificationService` interface and a console implementation. Nothing in the request path calls it.
- `src/server/jobs/sla-monitor-job.ts:6-47`: reads tickets whose stored snapshot is at risk or breached and logs a notification per deadline. It reads stored health, so it never discovers a breach that happened since the last write.
- `src/server/jobs/support-summary-job.ts:8-23`: logs one summary per queue.
- `src/app/api/uploads/route.ts:8-17` → `src/server/uploads/service.ts:6-17`: returns a storage key and a `PUT /api/uploads/local/<key>` URL. No route serves that URL, and the intent is not tied to a ticket the caller can access.

No scheduler invokes either job; they are functions you would call from a worker.

## Exercises

1. **Goal:** see the error-contract mismatch. **Check:** `PATCH /api/tickets/<id>` with `{"subject":"x"}`; the response body has `issues.fieldErrors.subject`, but the UI shows only "Validation failed". Change `fetchJson` to surface the first field error.
2. **Goal:** observe the priority-driven SLA rewrite. **Check:** change a 10-hour-old `low` ticket to `urgent`; the new `sla.resolutionDueAt` becomes `createdAt + resolutionTargetMinutesUrgent` of the queue's policy (`sla-engine.ts:90-93`); if that moment is already past, `resolutionHealth` becomes `breached` on the same request.
3. **Goal:** make the SLA job meaningful. **Check:** change `runSlaMonitorJob` to recompute health with `calculateSlaSnapshot` for open tickets before deciding whom to notify, and upsert the new snapshot; a ticket whose deadline passed since its last update should now be reported.
</content>
