# Trace lab: two creates and one denied actor

Use this table while stepping through [`ticket-reference.test.mjs`](../tests/ticket-reference.test.mjs). The queue fixture is `q1` with a default SLA policy; the normal actor has `queueIds: ["q1"]`; the denied actor has an empty list.

| Step | First create | Second create | Denied create |
|---|---|---|---|
| Permission | `tickets:create` passes | passes | passes |
| Queue access | `q1` visible | `q1` visible | throws outside visibility |
| Queue read | returns policy | returns policy | never reached |
| SLA snapshot | called with new/low | called with new/low | never reached |
| Reference | `SUP-1111...1111` | `SUP-2222...2222` | none |
| Repository write | one record | one record | zero |

The exact UUID strings come from the injected `randomUUID` sequence in the test. After hyphen removal and uppercasing, each suffix has 32 characters. The service returns the repository result, so the record captured by the fake is also the value used to verify format. Compare this trace with the original snapshot: the old generator would derive both references from the clock, making same-millisecond requests share a suffix. The trace also shows why the queue test is relevant to CRUD ownership even though it is independent of identifier entropy.

For a senior extension, add a row for a queue with `defaultSlaPolicy: null`. Permission and queue access pass, queue lookup returns the malformed queue, and the service raises `QUEUE_SLA_POLICY_REQUIRED` before reference generation and repository persistence. That branch proves validation of operational prerequisites sits between authorization and the write. Do not collapse all failures into “create failed”; each branch has a distinct boundary and evidence.
