# Purchase Request: Design

Status: approved by the project owner on 2027-01-01.

This document records the result of the discussion and is the basis for the build. Section numbers follow the module documentation structure. Sections 1 and 5-11 are in [purchase-request_architecture.md](purchase-request_architecture.md).

## 2. Summary

Item requests are currently made through WhatsApp, so there is no clear record of them. The Purchase Request module records every request, passes it to the PR Admin to accept or decline, and makes accepted items available to Purchasing and Goods Received. As a result, every request is recorded and requesters can follow the status of their own items.

## 3. Background and goals

### Goals

- Requesters can request items to be purchased, and the system records them.
- Every request reaches the PR Admin.
- Requesters can see the status of the items they requested.

### Scope and limitations

1. **Not everyone can enter a request.** The flow is person → Requester → PR Admin. Requests are collected by the people appointed as Requester. For example, if Budi is appointed as the Requester for the inventory department, people there ask Budi, and they cannot create requests themselves. A Requester is not limited to one department, so Budi can also create requests for other departments. Anything between the person and the Requester happens outside the system.
2. **For now (2027-01-01), the status goes no further than On Purchasing**, because other modules such as Purchasing and Goods Received are not ready.
3. **Access:** roles and permissions follow the rules of the rental project.
4. **Notifications are not built yet.**

## 4. Requirements

| ID | Requirement | Type |
|---|---|---|
| FR-1 | The requester can create a request with one or more items | Functional |
| FR-2 | The requester can view their own requests, the status of each item, and the reason for a rejected or closed item | Functional |
| FR-3 | The requester can edit or cancel an item while it is Pending | Functional |
| FR-4 | The PR Admin can view the requests of all requesters | Functional |
| FR-5 | The PR Admin can accept one item or all Pending items and must enter Purchase By | Functional |
| FR-6 | The PR Admin can decline one item or all Pending items and must enter a reason | Functional |
| FR-7 | The PR Admin can return a decided item to Pending while it has no PO or GR | Functional |
| FR-8 | The PR Admin can close an accepted item that is not Completed and must enter a reason | Functional |
| FR-9 | Accepted items are available to Purchasing and Goods Received | Functional |
| FR-10 | The item status follows PO and GR data once those modules are ready | Functional |
| FR-11 | Every change is recorded in the log: who, when, and the old and new values | Functional |
| NFR-1 | Comfortable to use on a phone browser | Non-functional |
| NFR-2 | Every action can only be done by users who have its permission | Non-functional |
| NFR-3 | Log entries cannot be edited or deleted | Non-functional |
| NFR-4 | Performance, availability, and scale: target not decided yet | Non-functional |

The numbers in NFR-4 are not decided yet, so no target is written; see open question 1. FR-1 to FR-8 are described one by one under Feature details.

### Item status

Status is kept per item, because items in one request can have different outcomes.

| Status | Condition | Source |
|---|---|---|
| Pending | Waiting for the PR Admin | Stored |
| Rejected | Declined by the PR Admin, with a reason | Stored |
| Cancelled | Cancelled by the requester | Stored |
| Closed | Closed by the PR Admin because the full quantity will not arrive, with a reason | Stored |
| On Purchasing | Accepted; no purchase order yet and goods not fully received | Derived |
| Ordered | Accepted; purchase order exists, goods not fully received | Derived |
| Received | Accepted; goods fully received, no purchase order yet | Derived |
| Completed | Accepted; purchase order and goods receipt are both complete | Derived |

A request is finished when every item is Completed, Rejected, Cancelled, or Closed. The request itself has no stored status.

```mermaid
stateDiagram-v2
    state "On Purchasing, Ordered, or Received" as Accepted
    [*] --> Pending
    Pending --> Pending: edit
    Pending --> Cancelled: cancel
    Pending --> Rejected: decline
    Pending --> Accepted: accept
    Accepted --> Pending: return, before any PO or GR
    Rejected --> Pending: return
    Accepted --> Completed: PO and GR complete
    Accepted --> Closed: close with a reason
```

### Feature details

| ID | Feature | Actor | Permission |
|---|---|---|---|
| FR-1 | Create a request | Requester | `pr:request` |
| FR-2 | View own requests | Requester | `pr:view` |
| FR-3 | Edit or cancel an item | Requester | `pr:edit` |
| FR-4 | View all requests | PR Admin | `pr:request-list` |
| FR-5 | Accept | PR Admin | `pr:accept` |
| FR-6 | Decline | PR Admin | `pr:decline` |
| FR-7 | Return to Pending | PR Admin | `pr:accept` |
| FR-8 | Close an item | PR Admin | `pr:accept` |

Every action that changes data is also recorded in the log by the system: who, when, and the old and new values. The user does nothing extra for this.

#### 4.1 Create a request (FR-1)

- **Overview:** the requester enters the purchase purpose and one or more items. The request then appears on the PR Admin dashboard.
- **Access:** only people appointed as Requester, who are given `pr:request`.
- **Limits:**
  - At least one item.
  - Each item needs a name, quantity, unit, PIC, department, and object. SKU is optional.
  - PIC is the person who needs the item. It can be picked from the active employees or typed freely, and is saved as text.
  - One item line is for one object (a unit or a need). The same item for two objects is entered as two lines.

```mermaid
flowchart TD
    A[Open New Request] --> B[Enter purchase purpose]
    B --> C[Add items]
    C --> D{Required fields complete?}
    D -->|No| C
    D -->|Yes| E[Submit]
    E --> F[Items are Pending and visible to the PR Admin]
```

#### 4.2 View own requests (FR-2)

- **Overview:** the requester sees their requests and the status of each item, including the reason for a rejected or closed item.
- **Access:** `pr:view`.
- **Limits:** only requests created by the user.

```mermaid
flowchart TD
    A[Open My Requests] --> B[Select a request]
    B --> C[See items, statuses, and reasons]
```

#### 4.3 Edit or cancel an item (FR-3)

- **Overview:** the requester corrects or cancels an item that has not been decided yet.
- **Access:** `pr:edit`.
- **Limits:** own requests only, and only items that are Pending. Decided items are locked, but other Pending items in the same request can still be changed. Cancelled items are kept, not deleted.

```mermaid
flowchart TD
    A[Open own request] --> B{Item is Pending?}
    B -->|No| C[Item is locked]
    B -->|Yes| D{Edit or cancel?}
    D -->|Edit| E[Change and save: stays Pending]
    D -->|Cancel| F[Item is Cancelled]
```

#### 4.4 View all requests (FR-4)

- **Overview:** the PR Admin sees the requests of every requester and opens one to decide on its items.
- **Access:** `pr:request-list`.
- **Limits:** this permission only allows viewing. Each decision needs its own permission.

```mermaid
flowchart TD
    A[Open Request List] --> B[Select a request]
    B --> C[Review its items]
```

#### 4.5 Accept (FR-5)

- **Overview:** the PR Admin accepts one item or all Pending items in a request and enters who will buy them. Accepted items become available to the Purchasing and Goods Received dashboards.
- **Access:** `pr:accept`.
- **Limits:** only Pending items. Purchase By is required and typed by the PR Admin. The forwarded date is recorded automatically.

```mermaid
flowchart TD
    A[Open a request] --> B[Choose one item or all Pending items]
    B --> C[Enter Purchase By]
    C --> D[Accept]
    D --> E[Status is On Purchasing]
    E --> F[Available to Purchasing]
    E --> G[Available to Goods Received]
```

#### 4.6 Decline (FR-6)

- **Overview:** the PR Admin declines one item or all Pending items in a request. The requester sees the reason.
- **Access:** `pr:decline`.
- **Limits:** only Pending items. A reason is required.

```mermaid
flowchart TD
    A[Open a request] --> B[Choose one item or all Pending items]
    B --> C[Enter the reason]
    C --> D[Decline]
    D --> E[Status is Rejected and the reason is visible]
```

#### 4.7 Return to Pending (FR-7)

- **Overview:** the PR Admin corrects a wrong decision by returning an accepted or rejected item to Pending.
- **Access:** `pr:accept`.
- **Limits:** not possible once the item has a purchase order or goods receipt. The current decision values are cleared from the item and kept in the log.

```mermaid
flowchart TD
    A[Open a decided item] --> B{Has a PO or GR?}
    B -->|Yes| C[Cannot be returned]
    B -->|No| D[Return to Pending]
    D --> E[Item can be edited and decided again]
```

#### 4.8 Close an item (FR-8)

- **Overview:** the PR Admin closes an item when the full quantity will not arrive, for example 10 requested and only 8 delivered.
- **Access:** `pr:accept`.
- **Limits:** only accepted items that are not Completed. A reason is required.

```mermaid
flowchart TD
    A[Open an accepted item] --> B{Completed?}
    B -->|Yes| C[Cannot be closed]
    B -->|No| D[Enter the reason]
    D --> E[Status is Closed]
```

## ERD

`purchase_order_detail` and `goods_received_detail` belong to other modules and are shown only for their relation. The ERD of all modules is in [erd.md](../../erd.md).

```mermaid
erDiagram
    users ||--o{ purchase_request : requester_id
    purchase_request ||--|{ purchase_request_detail : pr_id
    sku |o--o{ purchase_request_detail : sku_id
    users |o--o{ purchase_request_detail : "decided_by, closed_by"
    purchase_request ||--o{ purchase_request_log : pr_id
    purchase_request_detail |o--o{ purchase_request_log : prd_id
    users ||--o{ purchase_request_log : user_id
    purchase_request_detail ||--o{ purchase_order_detail : prd_id
    purchase_request_detail |o--o{ goods_received_detail : prd_id
```

### purchase_request

| Key | Column | Notes |
|---|---|---|
| PK | pr_id | |
| | pr_no | Unique, generated automatically |
| FK | requester_id | User who created the request |
| | created_at | Automatic |
| | purchase_purpose | |

### purchase_request_detail

| Key | Column | Notes |
|---|---|---|
| PK | prd_id | |
| FK | pr_id | |
| FK | sku_id | Nullable |
| | item_name | |
| | qty | Greater than 0 |
| | unit | |
| | pic | Text, not a foreign key |
| | department | |
| | object | One object per line |
| | status | `pending`, `accepted`, `rejected`, `cancelled`, `closed` |
| FK | decided_by | Nullable; who accepted or rejected |
| | decided_at | Nullable; for an accepted item this is the forwarded date |
| | purchase_by | Text; required when accepted |
| | reject_reason | Required when rejected |
| FK | closed_by | Nullable |
| | closed_at | Nullable |
| | close_reason | Required when closed |

### purchase_request_log

| Key | Column | Notes |
|---|---|---|
| PK | log_id | |
| FK | pr_id | |
| FK | prd_id | Nullable; empty when the change is to the request itself |
| | action | `create`, `edit`, `cancel`, `accept`, `reject`, `return_to_pending`, `close` |
| | changes | Old and new values, including purchase_by and reject_reason |
| FK | user_id | Who made the change |
| | created_at | Automatic |

The item row holds the current values; the log holds the history. Both are saved in one transaction. Log rows are only added, never edited or deleted.

## Notes for sections 13 and 14

### Decisions

| Decision | Reason or alternative |
|---|---|
| Status per item, not per request | One item can be declined on its own |
| Ordered, Received, and Completed are derived | PO and GR can come in either order, and their data belongs to other modules |
| purchase_by and reject_reason are kept in both the item and the log | Alternative: log only. Every list would then need to look up the latest log row, and required values would be harder to enforce |
| PIC is text with suggestions, not a foreign key | Chosen by the project owner. Typed names may be spelled differently |
| A Requester can create requests for any department | Chosen by the project owner. Alternative: assign Requesters per department, which needs extra data |
| Departments are a fixed list: `inventory`, `machining`, `maintenance`, `other` | Decided by the project owner on 2027-01-01 |
| One object per line | The quantity for each object stays clear |

### Open questions

1. **Usage:** how many users and requests per month are expected?
2. **PR Admin:** which role is it? This must be decided before the backend, because access follows the rental rules.
3. **Editing a request:** can the requester add new items or change the purchase purpose after some items have been decided?
4. **Complete purchase order:** if only part of the quantity is ordered, is the purchase order side complete? To be decided with the Purchasing module.
5. **Tracing receipts:** `erd.md` says `goods_received_detail.prd_id` is cleared when the PO is created. Received quantity must then be traced through the PO item. To be decided with the Goods Received module.
