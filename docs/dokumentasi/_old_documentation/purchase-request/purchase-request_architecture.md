# Purchase Request: Architecture

This document covers sections 1 and 5-11 and is based on the approved [design](purchase-request_design.md). It describes the target. The comparison with the code that already exists is done at the frontend stage.

## 1. Document information

| Item | Value |
|---|---|
| Author | Claude, from the discussion with the project owner |
| Reviewer | Project owner |
| Status | Approved by the project owner on 2027-01-01 |
| Version | 0.1 |
| Date | 2027-01-01 |

## 5. Architecture

```mermaid
flowchart LR
    B[Browser: phone or desktop] --> W[Web: React]
    W -->|/api/purchase-requests| A[API: Express]
    A --> C[core: sign-in, permissions, database pool]
    A --> M[purchase-request module]
    M -->|read and write| I[(inventory: PR tables)]
    M -->|read| S[(inventory: sku)]
    M -->|read| H[(hr: users, employee)]
    C -->|read| X[(access: permissions)]
    M -.->|read, once those modules are ready| P[(inventory: PO and GR tables)]
```

| Component | Location | Role |
|---|---|---|
| Web pages | `web/src/pages/purchase-request/` | Screens for requesters and the PR Admin |
| API module | `api/src/modules/purchase-request/` | Validation, rules, and database access of this module |
| Shared API code | `api/src/core/` | Sign-in, permission checks, database pool |
| Database | PostgreSQL, schema `inventory` | Request data. Schemas `hr` and `access` are shared with other systems |

**Technology:** the current project stack, with no new dependencies. API: Node.js 22, Express 5, TypeScript, `pg`, `zod`. Web: React 19, React Router 7, Vite, Tailwind CSS 4.

### Pages

| Address | Page | Permission |
|---|---|---|
| `/purchase-request` | My Requests | `pr:view` |
| `/purchase-request/new` | New Request | `pr:request` |
| `/purchase-request/:pr_id` | Own request; edit and cancel items | `pr:view` |
| `/purchase-request-list` | Request List for the PR Admin | `pr:request-list` |
| `/purchase-request-list/:pr_id` | Request detail with decisions | `pr:request-list` |

On a phone, items are shown as stacked cards instead of a wide table, and the main action stays within reach. Each request has its own address, so reloading or sharing a link keeps the page.

### Relation to other modules

- Modules do not import each other's code; this is checked by `npm run lint:modules`.
- "Forwarding" does not copy data. Purchasing and Goods Received read items whose stored status is `accepted`.
- Only this module writes to its three tables.
- Before Purchasing or Goods Received links a row to a `prd_id`, it must lock that item row and check that the status is `accepted`. This prevents an item from being returned to Pending at the same moment.

## 6. System flow

### Main flow

```mermaid
sequenceDiagram
    actor R as Requester
    actor P as PR Admin
    participant A as API
    participant D as Database
    R->>A: Create request
    A->>A: Check permission and validate
    A->>D: Save request, items, and log in one transaction
    A-->>R: Request with its PR number
    P->>A: Open the request list
    A-->>P: Requests with Pending items
    P->>A: Accept items with Purchase By
    A->>D: Lock request, check every item is Pending
    A->>D: Update items and add log in one transaction
    A-->>P: Updated request
    R->>A: Open own request
    A-->>R: Status is On Purchasing
```

Every action that changes data follows the same steps: check permission, validate, start a transaction, lock the request row, check the current status, update, add the log rows, commit.

### Status shown to users

The stored value is used directly, except for `accepted`, which is derived when data is read:

| PO exists | Goods fully received | Shown as |
|---|---|---|
| No | No | On Purchasing |
| Yes | No | Ordered |
| No | Yes | Received |
| Yes | Yes, and the PO is complete | Completed |

Goods fully received with a PO that is not yet complete is shown as Ordered. The definition of a complete PO is still open. Until the Purchasing and Goods Received modules are ready, `accepted` is always shown as On Purchasing.

### Failure flow

| Situation | Result |
|---|---|
| Invalid or missing data | 400; nothing is saved and the form keeps its values |
| Session expired | 401; the user signs in again |
| No permission | 403 |
| Request does not exist, or belongs to someone else | 404, the same message for both |
| Item was already decided, edited out of Pending, or cancelled | 409; the user reloads to see the latest status |
| One item in a group decision is no longer Pending | 409; none of the items are changed |
| Return to Pending when a PO or GR exists | 409 |
| Failure while saving | 500; the whole transaction is rolled back |
| No connection | Message on the page; the web does not retry by itself, to avoid duplicate requests |

The submit button is disabled while a request is being sent.

## 7. Data design

The ERD and column meanings are in the [design](purchase-request_design.md#erd). This section adds types, rules, and indexes.

### Schema

**inventory.purchase_request**

| Column | Type | Rule |
|---|---|---|
| pr_id | uuid | PK, generated |
| pr_no | varchar(20) | Unique, not null, from a sequence, e.g. `PR-000001`. Numbers can have gaps |
| requester_id | uuid | Not null, FK to `hr.users` |
| created_at | timestamptz | Not null, default now |
| purchase_purpose | text | Not null |

**inventory.purchase_request_detail**

| Column | Type | Rule |
|---|---|---|
| prd_id | uuid | PK, generated |
| pr_id | uuid | Not null, FK to `purchase_request` |
| sku_id | varchar(20) | Nullable, FK to `inventory.sku` |
| item_name | varchar(255) | Not null |
| qty | numeric(14,3) | Not null, greater than 0 |
| unit | varchar(20) | Not null |
| pic | varchar(150) | Not null |
| department | varchar(50) | Not null; one of `inventory`, `machining`, `maintenance`, `other` |
| object | varchar(255) | Not null |
| status | varchar(10) | Not null, default `pending`, one of the five stored values |
| decided_by, decided_at | uuid, timestamptz | Filled for `accepted`, `rejected`, and `closed`; otherwise empty |
| purchase_by | varchar(150) | Filled for `accepted` and `closed`; otherwise empty |
| reject_reason | text | Filled only for `rejected` |
| closed_by, closed_at, close_reason | uuid, timestamptz, text | Filled only for `closed` |

`decided_by` and `closed_by` are FKs to `hr.users`. The "filled" rules are database check constraints, so an item can never be rejected without a reason or accepted without Purchase By.

**inventory.purchase_request_log**

| Column | Type | Rule |
|---|---|---|
| log_id | bigint | PK, generated identity |
| pr_id | uuid | Not null, FK to `purchase_request` |
| prd_id | uuid | Nullable, FK to `purchase_request_detail` |
| action | varchar(20) | Not null, one of the seven actions |
| changes | jsonb | Not null, e.g. `{"qty": {"old": 10, "new": 12}}` |
| user_id | uuid | Not null, FK to `hr.users` |
| created_at | timestamptz | Not null, default now |

A database trigger rejects updates and deletes on this table. Creating a request adds one `create` row for the request and one for each item.

### Indexes

| Table | Columns | Used for |
|---|---|---|
| purchase_request | requester_id, created_at | My Requests |
| purchase_request | created_at | Request List, newest first |
| purchase_request_detail | pr_id | Items of a request |
| purchase_request_detail | status | Filtering by status; accepted items for other modules |
| purchase_request_log | pr_id, created_at | History of a request |

### Retention

Requests, items, and logs are kept permanently. The application never deletes them.

### Migration

An earlier version of the first two tables is recorded as existing in staging, and as not existing in live. The suggestion is a new migration that changes the staging tables and keeps their rows. Old values that have no place in the new structure, such as `date`, `remarks`, or several objects on one item, need a decision before it is written. The final approach is decided after the comparison at the frontend stage.

## 8. API design

All paths start with `/api/purchase-requests`. Requests and responses are JSON. Ids are UUIDs.

| Method | Path | Permission | Result |
|---|---|---|---|
| GET | `/form-options` | `pr:view` | Active SKUs, active employee names, departments |
| GET | `/mine` | `pr:view` | Own requests, newest first |
| GET | `/` | `pr:request-list` | All requests, newest first |
| GET | `/:pr_id` | `pr:view` or `pr:request-list` | One request. Without `pr:request-list`, own requests only |
| POST | `/` | `pr:request` | 201 and the new request |
| PATCH | `/items/:prd_id` | `pr:edit` | Edit a Pending item of an own request |
| POST | `/items/:prd_id/cancel` | `pr:edit` | Cancel a Pending item of an own request |
| POST | `/:pr_id/accept` | `pr:accept` | Accept one or more Pending items |
| POST | `/:pr_id/decline` | `pr:decline` | Decline one or more Pending items |
| POST | `/items/:prd_id/return` | `pr:accept` | Return an accepted or rejected item to Pending |
| POST | `/items/:prd_id/close` | `pr:accept` | Close an accepted item that is not Completed |

Every action returns the whole updated request, so the page can refresh without another call. Adding items to an existing request and changing its purchase purpose have no endpoint yet, because that is still an open question.

### Request bodies

| Endpoint | Body |
|---|---|
| POST `/` | `purchase_purpose`, `items[]` (at least one) |
| PATCH `/items/:prd_id` | The full item, same fields as in `items[]` |
| `accept` | `prd_ids[]`, `purchase_by` |
| `decline` | `prd_ids[]`, `reason` |
| `close` | `reason` |
| `cancel`, `return` | None |

Fields of an item: `sku_id` (optional), `item_name`, `qty`, `unit`, `pic`, `department`, `object`. Length limits follow the schema; `purchase_purpose` and `reason` are at most 2000 characters. "Accept all" sends the ids of the Pending items shown on the page, so an item that was not on the screen is never accepted.

```json
{
  "purchase_purpose": "Repair of unit A",
  "items": [
    {
      "item_name": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "pic": "PIC name",
      "department": "maintenance",
      "object": "Unit A"
    }
  ]
}
```

### List parameters and response

`/mine` and `/` accept `q` (PR number, item name, PIC, object, or purpose), `status`, `page` (default 1), and `limit` (default 25, at most 100). A request matches `status` when at least one of its items has that status. The response is `{ "requests": [...], "total": 120 }`.

### Response of one request

```json
{
  "pr_id": "uuid",
  "pr_no": "PR-000001",
  "requester": "Requester name",
  "is_owner": true,
  "created_at": "2027-01-01T09:00:00Z",
  "purchase_purpose": "Repair of unit A",
  "items": [
    {
      "prd_id": "uuid",
      "sku_id": null,
      "item_name": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "pic": "PIC name",
      "department": "maintenance",
      "object": "Unit A",
      "status": "on_purchasing",
      "decided_by": "PR Admin name",
      "decided_at": "2027-01-01T10:00:00Z",
      "purchase_by": "Buyer name",
      "reject_reason": null,
      "closed_by": null,
      "closed_at": null,
      "close_reason": null
    }
  ]
}
```

`status` is the status shown to users: `pending`, `rejected`, `cancelled`, `closed`, `on_purchasing`, `ordered`, `received`, or `completed`.

### Error codes

Errors use `{ "error": "message in English" }`.

| Code | When |
|---|---|
| 400 | Invalid body or parameter, or unknown SKU |
| 401 | Not signed in |
| 403 | Permission denied |
| 404 | Not found, or not the user's own request |
| 409 | The action conflicts with the current status |
| 500 | Server error; details are only in the server log |

## 9. External integrations

Not applicable. The module does not call any external service. It only uses the project's own PostgreSQL database, so no timeout, retry, or fallback for an external service is needed.

## 10. Security

- **Authentication:** the existing sign-in with `hr.users` and the `inventory.sid` session cookie (HTTP-only, 8 hours, HTTPS only in production). Every endpoint requires a signed-in, active user.
- **Authorization:** each endpoint checks its permission in the API. Hiding a button in the web is only for convenience.
- **Ownership:** view, edit, and cancel also check that the request belongs to the user. This applies to everyone, including Superadmin; only `pr:request-list` allows viewing the requests of others.
- **Permission keys:** six keys must be registered in `access.permission` and granted by role or user: `pr:request`, `pr:view`, `pr:edit`, `pr:request-list`, `pr:accept`, `pr:decline`. Superadmin has every permission. No key is given automatically to every active user, because the design limits requests to people who have access.
- **Existing keys:** the project currently uses `purchase_request:*` keys, and some are given to every active user. Replacing them affects schema `access`, which is shared with rental, so it needs the owner's confirmation before the backend stage.
- **Input:** validated with `zod`; SQL always uses parameters. The user, PR number, statuses, and times are set by the server and never taken from the client.
- **Sensitive data:** the module stores names of employees, but no passwords or payment data. `form-options` returns employee names only.
- **Audit:** every change is recorded in `purchase_request_log`.

## 11. Operations

- **Deployment:** the API and web are built into one Docker image that serves both on port 3100. The database is separate. Settings such as `DB_*` and `SESSION_SECRET` come from the environment.
- **Order:** back up the database, run the migration, register the permissions, then deploy the new image. The migration runs by hand, on staging first and then on live.
- **Checks before deployment:** `npm run typecheck` and `npm run lint:modules` in `api/`, and `npm run build` in `web/`. No CI workflow was found in the repository, so these are run by hand.
- **Monitoring:** `GET /api/health` checks the server and its database connection. Server errors are written to the container log.
- **Alerts:** none exist in the repository. The suggestion is an uptime check on `/api/health`; the tool and the recipient are not decided.
- **Rollback:** deploy the previous image and run the reverse script that is written together with the migration. Restore the backup only if the reverse script cannot recover the data, because a restore also removes data entered after the backup.
- **Known limitation:** sessions are kept in server memory, so every restart or deployment signs all users out. This is a project-wide issue, outside this module.

## Notes for sections 13 and 14

### Decisions

| Decision | Reason |
|---|---|
| One endpoint for deciding one or several items | "One item" and "all" follow the same rules and are saved together |
| A group decision is all or nothing | The PR Admin never has to find out which items were skipped |
| Lists are paged by the server | The list keeps growing, because requests are never deleted |
| Text columns with check constraints instead of database enums | Values are easier to change later |
| No page for viewing the log in the first version | Chosen by the project owner; changes are still recorded |

### Open questions

The open questions in the design still apply. This document adds:

1. **Permission keys:** may `pr:*` replace the existing `purchase_request:*` keys?
2. **Edit just before a decision:** if the requester changes an item while the PR Admin has the page open, the PR Admin could accept values they have not seen. The suggestion is to send the values' last log id with the decision and return 409 if it has changed.
