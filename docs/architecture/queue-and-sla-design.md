# Queue and SLA Design

## Queue goals

- group work by business function
- support ownership and visibility boundaries
- support backlog reporting
- allow manual assignment (rules-based assignment is not implemented)

## Queue model as implemented

- `Queue` (`prisma/schema.prisma:117-132`) has a unique `key`, a `visibility` enum (`internal`, `restricted`, `shared`, `:18-22`), `isActive`, and an optional `defaultSlaPolicyId` (`:124-125`).
- `QueueMembership` (`:134-146`) links users to queues; `isPrimary` is stored but unused.
- `Queue.visibility` is stored and returned in summaries (`src/server/repositories/prisma/prisma-queue-repository.ts:25`, `:66`) but **no authorization code reads it**. Access is decided purely by membership (`src/server/policies/permissions.ts:66-72`).
- A queue without a default policy cannot receive tickets: `createTicket` and `updateTicket` throw 400 `QUEUE_SLA_POLICY_REQUIRED` (`src/server/modules/tickets/service.ts:60-65`, `:133-138`), and `addComment` does the same (`:267-272`).

## SLA goals

- track first-response and resolution deadlines
- show healthy, at-risk, breached and paused states
- pause countdowns while waiting on the customer
- preserve auditability of deadline changes

## SLA implementation

`calculateSlaSnapshot` (`src/server/modules/shared/sla-engine.ts:84-105`) is a pure function called on every create, update and comment:

1. Deadlines are always `createdAt + target(priority)` (`:86-93`, targets per priority band from `minutesForPriority`, `:23-51`).
2. Pause: only `waiting_on_customer` pauses, and only the **resolution** clock (`:94`, `:100`). `pending` does not pause.
3. Health (`:57-82`): paused → `paused`; completed → `healthy` if on time, else `breached`; otherwise `breached` past due, `at_risk` within a fixed 30 minutes (`:77`), else `healthy`.
4. `pausedAt` is set to `now` on every evaluation while paused (`:101`), so it records the last evaluation, not when the pause began.

### Consequences worth knowing

- **Pauses do not extend deadlines.** There is no accumulated pause time; leaving `waiting_on_customer` after the deadline produces `breached` immediately.
- **Priority changes rewrite history.** Because deadlines are recomputed from `createdAt` with the current priority, raising priority can retroactively breach a ticket, and lowering it can turn a breach back into `healthy`.
- **Queue moves change the policy retroactively** for the same reason (`service.ts:130-138`, `:227-235`).
- **Customer replies count as first response.** `shouldCaptureFirstResponse` checks only that the comment is public and that no first response exists (`src/server/modules/tickets/workflow.ts:31-36`); it ignores the author's role, so a `customer_portal_user` reply would satisfy the first-response SLA.
- **Stored health goes stale.** Health is only recomputed when the ticket is touched. Dashboards and the SLA monitor job read the stored values (`src/server/jobs/sla-monitor-job.ts:7-18`).

## Escalation implementation

- Escalations are rows in `Escalation` (`schema.prisma:297-312`) with reason, status (default `active`), and optional acknowledge/resolve timestamps.
- Moving a ticket to `escalated` creates a row with reason `manual` unless `escalationReason` is supplied (`service.ts:237-251`; `workflow.ts:38-51`).
- Nothing ever sets an escalation to `acknowledged` or `resolved`, and leaving the `escalated` status does not close open escalation rows.
- `escalatedAt` is overwritten with `now` on **every** update while the ticket remains escalated (`service.ts:220`), so it records the last edit, not the escalation time. The same pattern resets `resolvedAt` on every update of a resolved ticket (`:218`).

## Async workflow design

- `runSlaMonitorJob` (`src/server/jobs/sla-monitor-job.ts:6-47`) logs a console notification per at-risk or breached deadline.
- `runSupportSummaryJob` (`src/server/jobs/support-summary-job.ts:8-23`) logs one summary per queue using the unscoped dashboard snapshot (`getSnapshot([])`).
- Notifications are console-only (`src/server/notifications/notification-service.ts:36-56`).

## Exercises

1. **Goal:** see `escalatedAt` drift. **Check:** escalate a ticket, wait a minute, change only its subject; the detail's `escalatedAt` moves to the time of the subject edit. Fix by keeping `existing.escalatedAt` when the status was already `escalated`.
2. **Goal:** confirm `pending` does not pause. **Check:** call `calculateSlaSnapshot` with status `pending` and `now` past the resolution deadline; `resolutionHealth` is `breached`, not `paused`.
3. **Goal:** design pause accounting. **Check:** list the schema fields you would add to `SlaSnapshot` (for example `accumulatedPauseMs`, `pauseStartedAt`) and rewrite step 1 above as `createdAt + target + accumulatedPause`.
</content>
