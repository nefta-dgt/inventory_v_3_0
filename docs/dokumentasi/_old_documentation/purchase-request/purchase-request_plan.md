# Purchase Request: Plan

Status: approved by the project owner on 2027-01-01. Last updated: 2027-01-01.

Based on the [design](purchase-request_design.md) and [architecture](purchase-request_architecture.md). This file is updated whenever there is progress: `[x]` is done, `[ ]` is not done yet.

## Progress

| Stage | State |
|---|---|
| 1. Discussion | Done |
| 2. Design | Approved 2027-01-01 |
| 3. Architecture | Approved 2027-01-01 |
| 4. Plan | Approved 2027-01-01 |
| 5. Frontend | In progress: F1 to F3 done |
| 6. Backend | Not started |
| 7. Documentation | Not started |
| 8. Push | Not started; only on the owner's command |

## Decisions needed

| # | Question | Needed before |
|---|---|---|
| Q2 | Can the requester add items or change the purchase purpose after the request is created? | F5 |
| Q4 | Permission keys: `pr:*` or the existing `purchase_request:*`? | B2 |
| Q5 | Which role is the PR Admin, and who are the Requesters? | B2 |
| Q6 | Should a decision be refused if the item was edited just before it? | B5 |
| Q7 | What happens to old staging data that has no place in the new structure? | B1 |
| Q8 | How many users and requests are expected, and what are the targets for NFR-4? | T4 |

Two other open questions, a complete PO and tracing receipts, are decided with the Purchasing and Goods Received modules and do not block this plan.

## 5. Frontend

Uses sample data only. The API and database are not changed at this stage.

- [x] F1. Compare the existing pages with the design, and give the owner a list of what to keep, change, or remove. **The owner decides before F2 starts.** Decided 2027-01-01, see below.
- [x] F2. Page addresses, menu, and sample data. The list, detail, and form already use the new fields and statuses
- [x] F3. New Request form (FR-1)
- [ ] F4. My Requests: list, search, status filter, and detail with reasons (FR-2)
- [ ] F5. Edit and cancel a Pending item (FR-3)
- [ ] F6. Request List and detail for the PR Admin (FR-4)
- [ ] F7. Accept and decline, for one item or all Pending items (FR-5, FR-6)
- [ ] F8. Return to Pending and close (FR-7, FR-8)
- [ ] F9. Check on phone and desktop sizes (NFR-1), and run the web build
- [ ] F10. Approval of the frontend by the owner

### F1 decisions

The existing pages are kept and adjusted.

- Date is removed; the creation date is recorded automatically.
- Remarks are removed from the request and its items.
- The progress bar is replaced by the status label and the decision details.
- The empty PR report page is removed.
- There is no history page in the first version. Changes are still recorded in the log.

### Until the backend stage

- Requests are sample data kept in the browser: reloading the page resets them. A note on the page says so.
- Editing, accepting, and rejecting are not on the pages until F5 and F7.
- The pages still check the existing `purchase_request:*` permissions, until Q4 is decided.

## 6. Backend

Starts after F10. Everything is done on staging first.

- [ ] B1. Migration for the three tables, with its reverse script. **The owner approves before it runs on staging.**
- [ ] B2. Register the permissions and grant them to roles or users (NFR-2). **Schema `access` is shared with rental, so the owner approves first.**
- [ ] B3. Create and read requests: `form-options`, `mine`, list, detail, create (FR-1, FR-2, FR-4)
- [ ] B4. Edit and cancel an item (FR-3)
- [ ] B5. Accept and decline (FR-5, FR-6)
- [ ] B6. Return to Pending and close (FR-7, FR-8)
- [ ] B7. Log for every change, protected from edits and deletes (FR-11, NFR-3)
- [ ] B8. Connect the pages to the API and remove the sample data
- [ ] B9. Update `erd.md` with the final structure

## Testing

- [ ] T1. Every main flow and failure flow in the architecture, on staging
- [ ] T2. Access: each permission, a user without permission, and someone else's request
- [ ] T3. Two people acting on the same item at the same time
- [ ] T4. Performance against the NFR-4 targets
- [ ] T5. `typecheck`, `lint:modules`, and web build

## 7. Documentation and release

- [ ] D1. Combine the design and architecture into `purchase-request_documentation.md` and `.id.md`, adjusted to the final result
- [ ] D2. Complete sections 12-15, including the test results and the user guide
- [ ] D3. Approval of the documentation by the owner
- [ ] D4. Push to GitHub, on the owner's command
- [ ] D5. Migration and deployment to live, on the owner's command

## Waiting for other modules

Not part of this plan; continued when the modules are ready.

- FR-9: Purchasing and Goods Received use the accepted items. This module only makes them available.
- FR-10: the Ordered, Received, and Completed statuses.
- Blocking Return to Pending once a PO or GR exists.
- Notifications.

## Change history

| Date | Change |
|---|---|
| 2027-01-01 | Plan created |
| 2027-01-01 | Plan approved; F1 comparison made |
| 2027-01-01 | F1 decided, F2 done |
| 2027-01-01 | Departments decided, F3 done |
