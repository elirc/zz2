# Database Design

## Goals

- normalize core operational entities
- keep audit trail queryable
- support realistic filtering and dashboards
- use indexes for common support workflows

## Early database themes

- strong enums for status, priority, role, comment visibility, SLA state
- append-only audit/event records for important transitions
- separate requester identity from internal user identity
- support many-to-many queue memberships and ticket tags

## To finalize next

- Prisma schema
- foreign keys and cascades
- index strategy
- attachment metadata shape
- saved view model

## Current schema coverage

- users, queues, queue memberships
- requesters
- tickets, tags, ticket links, merged tickets
- ticket comments and attachments
- SLA policies and SLA snapshots
- escalations
- audit logs
- saved views

## Current index strategy

- ticket queue/status/priority combinations for worklists
- ticket assignee/status for workload views
- requester and ticket timestamps for requester history
- SLA health indexes for breach/at-risk reporting
- audit action/timestamp indexes for timeline queries

## Index strategy checked against the queries

| Index | Line | Query it serves |
|---|---|---|
| `Ticket @@index([queueId, status, priority])` | `prisma/schema.prisma:205` | queue-scoped lists filtered by status/priority (`src/server/repositories/prisma/prisma-ticket-repository.ts:114-134`) |
| `Ticket @@index([assigneeId, status])` | `:206` | assignee filter in the same builder (`:120`) |
| `Ticket @@index([status, updatedAt])` | `:208` | default sort `updatedAt desc` (`:111`) when filtered by status |
| `SlaSnapshot @@index([firstResponseHealth])`, `[resolutionHealth]` | `:293-294` | SLA monitor job (`src/server/jobs/sla-monitor-job.ts:7-13`) |
| `AuditLog @@index([ticketId, createdAt])` | `:328` | detail include, ordered newest first (`prisma-ticket-repository.ts:61-72`) |

Search uses `contains` with `mode: "insensitive"` on subject, reference and requester name/email (`:123-131`); none of those columns has a trigram index, so search is a sequential scan as data grows.

## Constraints worth knowing

- `Ticket.reference @unique` (`:174`) with references generated as `SUP-` + 32 uppercase hex characters from a UUID (`src/server/modules/tickets/service.ts:20-26`), replacing an earlier millisecond-timestamp scheme that could collide (comment at `:21-24`).
- `Requester` and `Queue` use `onDelete: Restrict` from `Ticket` (`:191`, `:193`); deleting either with tickets attached fails.
- `Attachment.uploadedById` (`:248`) is a plain string without a relation, so referential integrity to `User` is not enforced.
- No migrations folder: the schema is applied with `prisma db push` (`package.json:14`), which cannot express data migrations.

## Exercises

1. **Goal:** check an index fit. **Check:** run `EXPLAIN` on the list query for a manager with no filters (no queue scope) sorted by `updatedAt desc`; note whether `[status, updatedAt]` is usable without a status predicate (it is not a leading-column match).
2. **Goal:** plan search. **Check:** write the `CREATE EXTENSION pg_trgm` and GIN index statements you would add for `Ticket.subject` and explain why Prisma's `contains` benefits from them.
