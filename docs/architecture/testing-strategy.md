# Testing Strategy

## Current approach

Keep testing light but meaningful, with emphasis on backend behavior that often regresses: workflow transitions, SLA calculation, and permission-sensitive service behavior. Outcomes below describe what the assertions expect; the suite was not re-run for this document.

## Runner wiring

- `npm test` → `vitest run` (`package.json:11`).
- `vitest.config.ts:6-12`: `environment: "jsdom"`, `globals: true`, setup file loading `@testing-library/jest-dom/vitest` (`vitest.setup.ts:1`), v8 coverage reporters. No `include` override, so Vitest's default glob applies.
- `tests/ticket-reference.test.mjs` uses `node:test` and the loader in `tests/helpers/load-typescript.mjs`, whose header says to run it with `node --experimental-vm-modules --test <file>` (`load-typescript.mjs:2`). Whether Vitest's default glob also collects it and how it reports a file with no Vitest suites was not verified here.

## Tests currently included

### `src/server/modules/tickets/workflow.test.ts` (4 cases)
- `closed → resolved` throws `AppError` (`:7-9`); `closed → open` is allowed (`:11-13`).
- First response is captured only for the first public reply, never for internal notes (`:15-19`).
- Escalation reason defaults to `manual` and respects an explicit reason (`:21-24`).

Blind spot: `shouldCaptureFirstResponse` takes no author role, and the test does not ask whether a customer reply should count.

### `src/server/modules/shared/sla-engine.test.ts` (2 cases)
- Urgent ticket 10 minutes after creation with a 15-minute target is `at_risk` (`:20-33`).
- `waiting_on_customer` pauses resolution health with reason `waiting_on_customer` (`:35-48`).

Blind spots: no breach case, no priority-change case, no test that pausing extends a deadline (it does not).

### `src/server/modules/tickets/service.test.ts` (3 cases)
Uses in-memory `FakeQueueRepository` and `FakeTicketRepository` that record the last record passed (`:85-128`).
- An agent changing `queueId` is rejected (`:131-140`).
- The first public reply sets `setFirstResponseAt` and writes a `comment_added` audit entry (`:142-153`).
- Two back-to-back creates produce distinct `SUP-` + 32 hex references (`:155-178`).

Blind spots: the fakes return the same base ticket regardless of input, so nothing checks that `changes`, `slaSnapshot` or `escalation` are computed correctly; the queue-scope override in the Prisma repository is invisible to a fake.

### `tests/ticket-reference.test.mjs` (2 cases)
Loads the real `service.ts` with `node:crypto`, the schemas module and the SLA engine stubbed (`:9-16`).
- References match `^SUP-[A-Z0-9]{32}$` and differ (`:22-35`).
- An actor without queue membership is rejected before any repository write (`:37-44`).

## What a more production-grade setup would add

- Repository integration tests against a dedicated Postgres database, starting with `buildWhere` (`src/server/repositories/prisma/prisma-ticket-repository.ts:114-134`).
- Route tests for auth failures, validation shape, and the escalation-permission path.
- Tests for `calculateSlaSnapshot` across priority changes and pauses.
- End-to-end tests for login, create, assign, reply, escalate, resolve and reopen.
- Security tests for session handling (missing `AUTH_SECRET`) and the upload-intent endpoint.

## Exercises

1. **Goal:** catch the list-scope override. **Check:** write an integration test (or a unit test that calls the exported `buildWhere` after exporting it) asserting that `buildWhere({ queueId: "other", ... }, ["q1"])` never yields `queueId: "other"`. It fails today.
2. **Goal:** catch the escalation bypass with the existing fakes. **Check:** in `service.test.ts`, set the fake ticket's status to `escalated`, call `updateTicket(actor, "ticket_1", { escalationReason: "customer_risk" })` as the agent, and assert it rejects. It resolves today, with `lastUpdateRecord.escalation` non-null.
3. **Goal:** pin the SLA priority rewrite. **Check:** add an SLA test showing that the same `createdAt` with priority `low` and then `urgent` yields different `resolutionDueAt` values, and record in the test name whether that is intended.
</content>
