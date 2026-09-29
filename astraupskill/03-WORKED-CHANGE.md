# Worked change: timestamp suffix to UUID suffix

The before and after snippets are intentionally limited to the generator, but the surrounding call site is part of the worked example. `createTicket` invokes the generator only after permission and queue checks and immediately places its result in the object sent to `ticketRepository.createTicket`. That means the test can observe the actual stored payload rather than testing a private helper in isolation. It also means changing the generator does not alter the actor ID, status, timestamps, SLA snapshot, tags, or queue assignment. A reviewer should use the snapshot to verify that no unrelated create semantics were rewritten while the identifier space changed.

The exact before code in [`service.ts.original.txt`](snapshots/src__server__modules__tickets__service.ts.original.txt) is:

```ts
function generateTicketReference() {
  return `SUP-${Date.now().toString().slice(-6)}`;
}
```

The current implementation in [`service.ts`](../src/server/modules/tickets/service.ts) is:

```ts
function generateTicketReference() {
  return `SUP-${randomUUID().replaceAll("-", "").toUpperCase()}`;
}
```

The import of `randomUUID` is from `node:crypto`; no route or repository signature changes. The create flow still checks `tickets:create`, checks queue visibility, loads the queue, rejects a missing default SLA policy, calculates the SLA snapshot, and calls `createTicket` with the generated reference. That narrow placement matters: the generator has no actor or database context, while the service has already established the context required to create a valid record.

The runtime test injects two known UUIDs, so it can prove the resulting references are distinct without waiting for randomness. It records repository records and checks the full regular expression. A second test uses an actor with `queueIds: []` and proves the repository is untouched. The patch does not add a retry around a unique violation, because that would require a defined error mapping and another reference policy. It also does not derive a reference from the ticket ID, because the ticket ID is created later by the repository. A reviewer can verify a real before/after behavior with one changed generator and two production service traces.
