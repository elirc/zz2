# Learning Docs

This folder is for studying the codebase like a stronger backend-focused engineer.

## Goals

- learn how modules fit together
- learn how requests move through the stack
- learn how stronger engineers review workflow-heavy systems
- learn how to read the codebase without getting lost

## Additional study docs

- `testing-notes.md`

## Suggested path through this folder

1. `how-to-study-this-codebase.md` — mindset.
2. `file-reading-order.md` — 13 stops with checks.
3. `backend-concepts-to-study.md` — concepts mapped to files.
4. `how-to-review-this-codebase.md` — the six review questions answered for this code.
5. `testing-notes.md` — what the tests protect and what they miss.
6. `build-journal.md` and `pr-slices.md` — how the code was built, with a reconciliation against the current code.

## Exercise

**Goal:** check your understanding after the path. **Check:** without opening the code, explain the request path of `PATCH /api/tickets/[ticketId]` from route to transaction, then verify your answer against `docs/architecture/data-flow.md`.
