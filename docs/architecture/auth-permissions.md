# Auth and Permissions

## Roles

`UserRole` (`prisma/schema.prisma:10-16`, mirrored in `src/server/domain/support.ts:3-9`): `support_agent`, `support_lead`, `support_manager`, `observer`, `customer_portal_user`.

## Permission design principles (as implemented)

- Permissions are explicit strings checked on the server (`src/server/policies/permissions.ts:4-14`).
- Roles define capability; queue membership narrows visibility for everyone except managers (`:66-72`).
- Write actions call `assertPermission` in the service, not in the route.

## Session

1. `POST /api/auth/login` (`src/app/api/auth/login/route.ts:6-18`) parses `loginSchema` (`src/server/modules/auth/schemas.ts:3-6`: valid email, password at least 8 characters) and calls `AuthService.login` (`src/server/modules/auth/service.ts:9-33`).
2. `login` loads the user with queue memberships (`src/server/repositories/prisma/prisma-user-repository.ts:41-54`), compares bcrypt, and throws 401 `INVALID_CREDENTIALS` for an unknown email *or* a wrong password (`service.ts:12-17`). An inactive user with a correct password gets 403 `USER_INACTIVE` (`:19-24`), which tells an attacker the password was right.
3. `setSessionCookie(user)` (`src/server/auth/session.ts:26-37`) signs an HS256 JWT with `sub`, `email`, `name`, `role`, 7-day expiry (`:13-24`) and stores it as `support_ops_session`: `httpOnly`, `sameSite: "lax"`, `secure` in production, `maxAge` 7 days.
4. The signing key is `AUTH_SECRET`, or the hard-coded fallback `local-dev-auth-secret-change-me` (`src/lib/env.ts:1`, `:8`). With the fallback in place, anyone who reads this repository can mint a valid token for any user id.
5. Every protected request: `requireApiUser()` (`src/server/auth/require-api-user.ts:4-15`) → `getCurrentUser()` (`src/server/auth/current-user.ts:10-30`) → `readSessionToken()` verifies the JWT (`session.ts:44-64`), then the user is **reloaded** by id. A missing or inactive user returns null → 401. Role and queue memberships come from the database, not the token, so revocation and role changes apply on the next request.
6. Logout (`src/app/api/auth/logout/route.ts:4-12`) only deletes the cookie (`session.ts:39-42`); a copied token stays valid for up to seven days, though deactivating the user still blocks it at step 5.

## Permission map

`permissionMap` (`src/server/policies/permissions.ts:16-51`):

| Role | Permissions |
|---|---|
| `support_agent` (`:17-25`) | dashboard:view, tickets:view, tickets:create, tickets:update, tickets:add-public-reply, tickets:add-internal-note, queues:view |
| `support_lead` (`:26-36`) | agent set + tickets:assign, tickets:escalate |
| `support_manager` (`:37-48`) | lead set + queues:manage |
| `observer` (`:49`) | dashboard:view, tickets:view, queues:view |
| `customer_portal_user` (`:50`) | tickets:view, tickets:add-public-reply |

`queues:manage` is granted but no endpoint checks it.

## Queue scope

- `canAccessQueue` (`:66-72`): managers pass; everyone else needs the queue id in `actor.queueIds`.
- `assertQueueAccess` (`:74-81`) throws 403 `QUEUE_FORBIDDEN`.
- Lists pass `accessibleQueueIds` (empty array meaning "all" for managers) into `buildWhere` (`src/server/repositories/prisma/prisma-ticket-repository.ts:114-134`). Note the merge: `...queueScope` first, then `...(input.queueId ? { queueId: input.queueId } : {})` (`:118-119`). Both set `queueId`, so a client-supplied `?queueId=` **replaces** the membership filter. An agent can list tickets from a queue they do not belong to by passing its id. Detail reads are safe because `getTicket` re-checks the ticket's queue (`src/server/modules/tickets/service.ts:50`).

## Where checks fire

| Operation | Checks | Lines |
|---|---|---|
| List tickets | tickets:view + queue scope (bypassable, above) | `service.ts:34-39` |
| Get ticket | tickets:view + `assertQueueAccess` on the loaded ticket | `:41-52` |
| Create ticket | tickets:create + `assertQueueAccess(input.queueId)` | `:54-56` |
| Update ticket | tickets:update; queue/assignee change needs tickets:assign; status `escalated` needs tickets:escalate | `:94`, `:105-121` |
| Comment | `getTicket` (view + queue), then add-internal-note or add-public-reply | `:256-263` |
| Dashboard | dashboard:view; scope by queueIds | `src/server/modules/dashboard/service.ts:8-14` |
| Queues | queues:view; scope by queueIds | `src/server/modules/queues/service.ts:8-13` |
| Lookups | authenticated only; queue/user lists scoped, requester list not | `src/app/api/lookups/route.ts:7-60` |
| Upload intent | authenticated only; no ticket or queue check | `src/app/api/uploads/route.ts:8-17` |

## Senior-review findings

1. **Hard-coded fallback signing secret** (`src/lib/env.ts:1`, `:8`). Fail closed instead: throw at startup when `AUTH_SECRET` is missing in production.
2. **List scope override** (`prisma-ticket-repository.ts:118-119`). Apply the client's `queueId` only if it is inside `accessibleQueueIds`.
3. **Escalation permission bypass.** The escalate check fires only when `input.status === "escalated"` (`service.ts:116-121`). An agent updating a ticket that is *already* escalated can send `escalationReason` without `status`; `nextStatus` is still `escalated` and `determineEscalationReason` returns the explicit reason (`src/server/modules/tickets/workflow.ts:42-44`), so a new `Escalation` row is created (`service.ts:244-251`) without `tickets:escalate`.
4. **Customer portal role is queue-scoped, not requester-scoped.** A `customer_portal_user` with a queue membership sees every ticket in that queue, including internal notes, audit entries and escalations, because `mapTicketDetail` never filters by visibility (`src/server/repositories/prisma/helpers.ts:222-224`). No such user is seeded, so this is latent.
5. **Requester directory to every role.** `/api/lookups` returns up to 25 requesters with emails and VIP flags regardless of role (`src/app/api/lookups/route.ts:20-30`).
6. **Inactive-account oracle** (`src/server/modules/auth/service.ts:19-24`).

## Exercises

1. **Goal:** confirm role changes are live. **Check:** sign in as the agent, change that user's role to `observer` in the database, then `PATCH /api/tickets/<id>` with `{"subject":"New subject"}`; expect 403 without signing out.
2. **Goal:** reproduce the list override. **Check:** remove the agent's membership in one queue, then `GET /api/tickets?queueId=<that queue id>`; tickets from it are returned, while `GET /api/tickets/<one of their ids>` returns 403 `QUEUE_FORBIDDEN`.
3. **Goal:** reproduce the escalation bypass. **Check:** as the lead, escalate a ticket; then as the agent (a member of that queue) send `PATCH {"escalationReason":"customer_risk"}`; the ticket detail's `escalations` array grows by one.
4. **Goal:** fail closed on the secret. **Check:** change `src/lib/env.ts` to throw when `AUTH_SECRET` is missing and `NODE_ENV === "production"`; `npm run build && npm start` without the variable must fail fast.
</content>
