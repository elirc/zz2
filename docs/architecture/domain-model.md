# Domain Model

## Primary entities

- `User`: internal staff account with role and queue memberships
- `Requester`: customer/person who opened or is affected by tickets
- `Queue`: operational support queue
- `Ticket`: central work item for support operations
- `TicketComment`: public reply or internal note
- `Attachment`: file linked to tickets or comments
- `SlaPolicy`: target definitions for first response and resolution
- `SlaSnapshot`: computed SLA deadlines and health state for a ticket
- `Escalation`: escalation records and reason tracking
- `AuditLog`: immutable operational history
- `Tag`: ticket classification label
- `SavedView`: stored filter/view for internal users

## Modeling principles

- tickets are the aggregate center for workflow activity
- comments distinguish public replies from internal notes explicitly
- history is append-only where practical
- workflow state changes are recorded separately from current ticket fields
- permissions depend on both role and queue visibility

## Early status model

- `new`
- `open`
- `pending`
- `waiting_on_customer`
- `resolved`
- `closed`
- `escalated`

## Early priority model

- `low`
- `medium`
- `high`
- `urgent`

## Early follow-up

- define relational schema and indexes
- define workflow transition rules
- define SLA pause/resume semantics
- define escalation triggers

## Current implementation notes

- `Ticket` is the operational aggregate root.
- `TicketComment` stores both public replies and internal notes using explicit visibility.
- `SlaSnapshot` stores current deadline state instead of recalculating only in the UI.
- `Escalation` is a first-class record, not just a status flag.
- `AuditLog` captures state-changing operations such as assignment, status, queue, and priority changes.
- `QueueMembership` supports queue-based visibility and assignment scope.
- `TicketLink` and `mergedIntoTicketId` provide realistic related-ticket modeling without full merge complexity.

## Where each entity lives and who writes it

| Model | Schema lines | Written by |
|---|---|---|
| `User` | `prisma/schema.prisma:98-115` | seed only |
| `Queue`, `QueueMembership` | `:117-146` | seed only |
| `Requester` | `:148-162` | seed only (tickets reference an existing requester id) |
| `Tag`, `TicketTag` | `:164-170`, `:211-220` | ticket create/update via `connectOrCreate` by name (`src/server/repositories/prisma/prisma-ticket-repository.ts:201-213`, `:262-278`) |
| `Ticket` | `:172-209` | `TicketService.createTicket` / `updateTicket` / `addComment` (first response) |
| `TicketComment` | `:222-237` | `addComment` (`prisma-ticket-repository.ts:350-415`) |
| `Attachment` | `:239-256` | nothing; `uploadedById` has no relation to `User` |
| `SlaPolicy`, `SlaSnapshot` | `:258-295` | seed (policies); every create/update/comment (snapshots) |
| `Escalation` | `:297-312` | `updateTicket` when the resulting status is `escalated` |
| `AuditLog` | `:314-330` | create, update (one row per changed field), comment |
| `SavedView`, `TicketLink` | `:332-357` | nothing |

## Gaps between the modeling principles and the code

- "Comments distinguish public replies from internal notes explicitly": true in storage (`TicketComment.visibility`, `:227`), but the read path never filters on it (`src/server/repositories/prisma/helpers.ts:222`), so the distinction only matters if a caller filters.
- "Workflow state changes are recorded separately": status changes are audit rows with `fieldName: "status"` (`src/server/modules/tickets/service.ts:207-216`); there is no dedicated status-history table.
- "Escalation is a first-class record": yes, but escalation rows never leave `active` (no code sets `acknowledged` or `resolved`).
- Enum values are lower-case in this schema (`:10-96`), unlike most of the sibling projects; the TypeScript literal arrays in `src/server/domain/support.ts:3-30` mirror them by hand.

## Exercises

1. **Goal:** find unwritten models. **Check:** grep `src/` for `savedView.`, `ticketLink.` and `attachment.` Prisma calls; none should appear.
2. **Goal:** reason about tag creation. **Check:** explain what happens when two concurrent updates add the same new tag name (`connectOrCreate` on a unique `name`, `:166`), and how Postgres resolves it.
