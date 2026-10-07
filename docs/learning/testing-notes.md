# Testing Notes

## What tests are included

- unit-style workflow tests for legal and illegal ticket transitions
- unit-style SLA tests for at-risk and paused states
- service-level tests that exercise permission-sensitive ticket behavior using fake repositories

## Why these tests were chosen

These protect the highest-risk backend rules with minimal setup cost. A stronger team usually tests expensive operational behavior first, not just components or happy-path CRUD.

## What this setup does not yet cover

- Prisma repository behavior against a real Postgres database
- full API route tests
- end-to-end browser flows
- background job behavior
- attachment handling

## What a more serious production-grade setup would look like

- dedicated Postgres test database with isolated schema per test run
- repository integration tests for ticket writes, audit logs, and reporting queries
- API tests that verify auth failures, validation failures, and successful mutations
- end-to-end tests for login, create ticket, assign, reply, escalate, resolve, and reopen flows
- performance tests for dashboards and queue backlog queries
- security tests for session handling and upload paths

## What stronger teams notice here

- early tests should anchor behavior-heavy backend rules
- fake repositories are useful for service-level tests, but they do not replace persistence tests
- once async jobs and attachments land, the test pyramid needs another layer

## Test inventory with line references

- `src/server/modules/tickets/workflow.test.ts:7-24`: four workflow cases.
- `src/server/modules/shared/sla-engine.test.ts:20-48`: at-risk and paused.
- `src/server/modules/tickets/service.test.ts:131-178`: agent queue change rejected; first public reply recorded; unique references.
- `tests/ticket-reference.test.mjs:22-44`: reference format and queue-authorization-before-write, run with `node --test` (see `docs/architecture/testing-strategy.md`).

## Behaviors no test covers yet (all confirmed in code)

- The list `queueId` override (`src/server/repositories/prisma/prisma-ticket-repository.ts:118-119`).
- Escalation creation without `tickets:escalate` on an already-escalated ticket (`src/server/modules/tickets/service.ts:116-121`, `:244-251`).
- `escalatedAt`/`resolvedAt` being reset by unrelated edits (`service.ts:218-220`).
- Retroactive SLA deadlines after a priority change (`src/server/modules/shared/sla-engine.ts:86-93`).

## Exercises

1. **Goal:** add one test per uncovered behavior. **Check:** write four failing tests (one per bullet above) using the existing fakes where possible; each should fail on today's code for the reason named.
2. **Goal:** make the fakes honest. **Check:** change `FakeTicketRepository.updateTicket` to apply `record.changes` to its stored ticket and return it; the existing three service tests should still pass.
