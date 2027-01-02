# Purchase Request

Living document. Describes what the Purchase Request (PR) feature does today, based on the code as of 2027-01-01.
Planned work is listed separately under "Not built yet".

## 1. Overview

A PR records items that someone needs: what, how many, for whom, and for which department.
The request admin reviews each item and either forwards it to Purchasing or rejects it.
It is its own section, separate from Purchasing.

| What | Where |
|---|---|
| Pages | `/purchase-request` (My Requests), `/purchase-request-list` (Purchase Request List, for the request admin) |
| Endpoints | `/api/purchase-requests` |
| API code | `api/src/modules/purchase-request/index.ts` |
| Web code | `web/src/pages/purchase-request/` |
| Tables | `inventory.purchase_request`, `purchase_request_detail` |
| Migrations | `api/sql/migrations/006` to `009`, applied to staging; not recorded as applied to live |

## 2. Use cases

| Use case | Permission | Who has it |
|---|---|---|
| Create a request | `purchase_request:create` | Every active user |
| View own requests | `purchase_request:view` | Every active user |
| Edit own request before any item is processed | `purchase_request:edit` | Every active user |
| View all requests; forward or reject items | `purchase_request:approve` | Admin Warehouse (the request admin) |

Superadmin has every permission, but even Superadmin cannot edit a request created by someone else.
A permission can also be denied to an individual user. The key `purchase_request:cancel` exists, but no endpoint uses it yet.

### Status

Status is kept per item, because one request can cover several departments.

| Status | Meaning |
|---|---|
| Submitted | Waiting for the request admin |
| Forwarded | Sent to Purchasing |
| Rejected | Not approved; the reason is shown on the item |

```mermaid
stateDiagram-v2
    [*] --> Submitted
    Submitted --> Forwarded: forward
    Submitted --> Rejected: reject with a reason
```

Each item can be decided only once. Ordered, Received, and Handed Over are already shown as steps, but nothing sets them yet.
A request whose items have different statuses shows a count instead, for example "2 statuses".

## 3. User guide

### Create a request
1. Open **Purchase Request**, then **My Requests**, and click **+ New Request**.
2. Fill in the date (required), Purchase Purpose, and Request Remarks.
3. Add the items. Item Name, Unit, Qty, Request By, and Department are required. SKU and Remarks are optional;
   choosing a SKU fills in the name and unit.
4. Click **Save Request**. The PR number (for example `PR-000001`) is generated automatically.

### Follow or edit your request
- **My Requests** shows only the requests you created. **Active** still has unfinished items; **Completed** means every item is finished.
- To edit, open the request and click **Edit**. This is only possible while every item is still Submitted.
- There is no cancel button yet; ask the request admin to reject the item.

### Review requests (request admin)
1. Open **Purchase Request List**. It shows requests from everyone and starts on the **To Review** tab.
2. Open a request. For each item, click **Forward to Purchasing**, or **Reject** and enter a reason.
3. The decision is saved immediately and cannot be undone in the app.

If a message says the item has already been processed, someone else decided it first. Reload the page.
Purchasing does not have a page for forwarded items yet; use the **With Purchasing** tab to see them.
To edit a request you created yourself, open it from **My Requests**.

### Search
Click the magnifying glass, fill in the filters, then click **Apply**. You can filter by keyword, PR number, Request By, SKU,
and date range. The request admin can also filter by creator. Remove a filter by clicking ✕ on its tag.

## 4. Frontend

| File | Role |
|---|---|
| `PurchaseRequestPage.tsx` | Both pages; loads the data and switches between list, detail, and form |
| `RequestList.tsx` | Tabs, search, and list |
| `RequestDetail.tsx` | Header, items, and progress steps of one request |
| `ItemActions.tsx` | Forward and Reject for one item |
| `RequestForm.tsx` | Create and edit form |
| `Dropdown.tsx` | Styled select and searchable select |
| `data.ts`, `ui.tsx` | Types, API mapping, tabs, and edit rule; shared styles and status labels |

- On wide screens (1024 px and up) the detail opens beside the list. On phones and tablets it is a full page.
- Search, filters, and tabs run in the browser on the full list.
- `/purchase-request/report` is an empty page and is not in the menu.

## 5. Endpoints

All paths start with `/api/purchase-requests` and require a login.

| Method | Path | Permission | Result |
|---|---|---|---|
| GET | `/mine` | `purchase_request:view` | Requests created by the user, newest first |
| GET | `/` | `purchase_request:approve` | All requests, newest first |
| GET | `/form-options` | `purchase_request:create` | Active SKUs and the department list |
| GET | `/:id` | `purchase_request:view` | One request; without the approve permission, only your own |
| POST | `/` | `purchase_request:create` | 201 with the new request |
| PATCH | `/:id` | `purchase_request:edit` | The updated request; creator only |
| POST | `/items/:id/forward` | `purchase_request:approve` | The whole request after the decision |
| POST | `/items/:id/reject` | `purchase_request:approve` | Same; body `{ "reason": "..." }`, required, at most 2000 characters |

| Error | When |
|---|---|
| 400 | Invalid body, unknown SKU, or an item line that does not belong to the request |
| 403 | The user does not have the permission |
| 404 | Not found, or not the user's own request |
| 409 | Editing a request that has a processed item, or deciding an item twice |

### POST and PATCH body

| Field | Rule |
|---|---|
| `date` | Required, `YYYY-MM-DD` |
| `purchase_purpose`, `remarks` | Optional, at most 2000 characters |
| `lines` | Required, at least one |
| `lines[].prd_id` | PATCH only: the existing item to update. Without it, a new item is added |
| `lines[].item_description` | Required, at most 255 characters |
| `lines[].qty` | Required, at least 0.001 |
| `lines[].unit` | Required, at most 20 characters |
| `lines[].request_by` | Required, at most 150 characters |
| `lines[].requested_department` | `inventory`, `machining`, `maintenance`, or `other` |
| `lines[].sku_id`, `remarks` | Optional |

```json
{
  "date": "2027-01-01",
  "purchase_purpose": "Workshop stock",
  "lines": [
    {
      "item_description": "Bolt M8",
      "qty": 20,
      "unit": "pcs",
      "request_by": "Requester name",
      "requested_department": "machining"
    }
  ]
}
```

PATCH sends the complete item list. Existing items left out of `lines` are marked `cancelled`, not deleted, and no longer appear.
Every save runs in one transaction, so a failure saves nothing.

## 6. Database

```mermaid
erDiagram
    users ||--o{ purchase_request : user_id
    users |o--o{ purchase_request_detail : decided_by
    purchase_request ||--o{ purchase_request_detail : pr_id
    sku |o--o{ purchase_request_detail : sku_id
```

- `users` is in schema `hr` and is only read. The other tables are in schema `inventory`.
- Primary keys are UUIDs. The PR number comes from a sequence, so numbers can have gaps.
- The header has no status. In the item table, `decision` holds `pending` (sent by the API as `submitted`), `forwarded`, or
  `rejected`, while `status` only says whether the line is `active` or `cancelled`.
- Column details are in [erd.md](../../erd.md#purchase-request).

## 7. Known limitations

1. **No notifications.** The request admin is not told about new requests, and the requester is not told about decisions.
2. **Who decided and when is saved but not shown** in the app or returned by the API.
3. **Edits leave no history.** Old values are overwritten; only removed items are kept, as cancelled.
4. **Request By is free text**, not linked to an employee, so the same person can be spelled in different ways.
5. **An open request has no address of its own.** Reloading the page returns to the list.
6. **All requests are loaded at once**, without pagination.

## 8. Not built yet

- Cancelling a request or an item.
- Purchasing sees forwarded items and creates a PO from them; status Ordered (stage 2).
- Receiving goods and handing them over to the department; statuses Received and Handed Over (stage 3).
- The PR report.

Plan and earlier decisions: [plan-backend-purchase-request.md](../../../plan/plan-backend-purchase-request.md).

## Change history

| Date | Change |
|---|---|
| 2027-01-01 | Document created. The user guide was moved here from `dokumentasi-dan-sop-user.md`. |
