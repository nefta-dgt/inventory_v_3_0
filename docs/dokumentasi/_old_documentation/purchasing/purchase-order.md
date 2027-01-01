# Purchase Order

Living document. Describes what the Purchase Order (PO) feature does today, based on the code as of 2026-12-26.
Planned work is listed separately under "Not built yet".

## 1. Overview

A PO records an order placed with a vendor: who it is from, which items, at what price, and any extra fees.
It belongs to the **Purchasing** section and is separate from Purchase Request, which has its own section.

| What | Where |
|---|---|
| Pages | `/purchasing/purchase-order`, `/purchasing/purchase-order/new`, `/purchasing/purchase-order/:po_id` |
| Endpoints | `/api/purchasing/purchase-orders` |
| API code | `api/src/modules/purchasing/purchaseOrders.ts` |
| Web code | `web/src/pages/purchase-order/` |
| Tables | `inventory.purchase_order`, `purchase_order_detail`, `purchase_order_other_fee` |

## 2. Use cases

| Use case | Permission |
|---|---|
| View the PO list and a PO's detail | `purchase_order:view` |
| Create a PO | `purchase_order:create` |

Only Superadmin has permissions at the moment. The keys `purchase_order:edit`, `purchase_order:void`, and
`purchase_order:correct_price` exist, but no endpoint uses them yet.

## 3. User guide

### Find a PO
1. Open **Purchasing**, then **Purchase Order List**. The newest order date is at the top.
2. Filter by type (All, Goods, Service, Asset), or search by PO number, vendor, requester, destination warehouse, or remarks.
3. Click a PO to open its detail.

### Create a PO
1. Click **+ New PO**. The button only appears with the create permission.
2. Fill in **PO Information**. Date and Vendor are required.
   - Requested By, Destination Warehouse, Ship To, and Remarks are optional.
   - Defaults: Purchase Type is Goods, Payment Method is Bank Transfer, Currency is USD, Exchange Rate is 1.
     Change the currency and rate if the order is not in USD.
3. Fill in **Order Items**. Pick a SKU for each item, then enter Qty and Unit Price.
   - Item Name is filled from the SKU and can be changed for this PO. The unit always follows the SKU.
   - Tax is a text note, for example "VAT 11%". It is not added to the total.
4. Add **Other Fees** if needed, for example shipping. Tick "Included in COGS" when the fee is part of the cost of goods.
5. Check the Grand Total, then click **Create Purchase Order**. The PO number is generated and the detail page opens.

Check everything before saving: a PO cannot be edited or voided in the app yet.
Items without a SKU and fees without a category are left out without a warning.

## 4. Frontend

| File | Role |
|---|---|
| `PurchaseOrderLayout.tsx` | Page header and the Purchase Order List / Vendor tabs |
| `PurchaseOrderListPage.tsx` | Table on desktop, cards on phones; search and filter run in the browser |
| `PurchaseOrderNewPage.tsx` | Create form; the action bar stays at the bottom on phones |
| `PurchaseOrderDetailPage.tsx` | Read-only detail |
| `SkuPicker.tsx` | SKU search by ID or name, showing at most 30 results |
| `types.ts`, `format.ts` | Types, option lists, money and date formats |

Items Subtotal is the sum of qty x unit price. Grand Total is Items Subtotal plus Other Fees.

## 5. Endpoints

All paths start with `/api/purchasing` and require a login.

| Method | Path | Permission | Result |
|---|---|---|---|
| GET | `/purchase-orders` | `purchase_order:view` | All POs with vendor, requester, destination, and `total` |
| GET | `/purchase-orders/form-options` | `purchase_order:create` | Active vendors, employees, warehouses, and SKUs |
| GET | `/purchase-orders/:po_id` | `purchase_order:view` | Header, `lines`, and `other_fees`; 404 if not found |
| POST | `/purchase-orders` | `purchase_order:create` | 201 with the new PO; 400 if the body is invalid |

### POST body

| Field | Rule |
|---|---|
| `vendor_id` | Required |
| `lines` | Required, at least one |
| `lines[].sku_id` | Required |
| `lines[].qty` | Greater than 0 |
| `lines[].unit_price` | 0 or more |
| `lines[].item_name`, `tax_type`, `remarks`, `item_date`, `category`, `list_price` | Optional |
| `other_fees[]` | Optional; `category` required, `nominal` 0 or more (default 0), `inc_cogs` default false |
| `order_date` | Optional; defaults to now |
| `currency` | 3 letters, default `USD` |
| `ex_rate` | Greater than 0, default 1 |
| `purchase_type` | `Goods`, `Service`, or `Asset` |
| `payment_method` | `Cash`, `Bank Transfer`, `Credit Term`, or `Company Card` |
| `employee_id`, `destination`, `ship_to`, `remarks` | Optional |
| `company`, `header_info`, `note_ppn`, `payment_terms`, `note_warranty`, `note_installation` | Optional; accepted by the API but not in the form |

```json
{
  "vendor_id": "<vendor_id>",
  "order_date": "2026-12-26",
  "currency": "IDR",
  "ex_rate": 1,
  "purchase_type": "Goods",
  "payment_method": "Bank Transfer",
  "lines": [{ "sku_id": "<sku_id>", "qty": 2, "unit_price": 150000 }],
  "other_fees": [{ "category": "Shipping", "nominal": 25000, "inc_cogs": true }]
}
```

The header, items, and fees are saved in one transaction, so a failure saves nothing.

## 6. Database

```mermaid
erDiagram
    vendor ||--o{ purchase_order : vendor_id
    employee |o--o{ purchase_order : employee_id
    warehouse |o--o{ purchase_order : destination
    purchase_order ||--o{ purchase_order_detail : po_id
    purchase_order ||--o{ purchase_order_other_fee : po_id
    sku ||--o{ purchase_order_detail : sku_id
```

- `employee` is in schema `hr` and is only read. The other tables are in schema `inventory`.
- IDs come from sequences: `PO-000001`, `POD-000001`, `FEE-000001`. Numbers can have gaps because a failed save still uses one.
- The PO tables come from the previous system. Column details and differences from the target design are in
  [erd.md](../../erd.md).

## 7. Known limitations

1. **The PR ID in the list is not real.** The page builds it from the PO number (`PO-000014` is shown as `PR-000014`).
   No link between PO and PR is stored, so do not use this column to trace a request.
2. **Status is always "Unreceived".** The API does not send a status, so this says nothing about whether goods arrived.
3. **The list total excludes Other Fees**, so it can be lower than the Grand Total on the detail page.
4. **Tax is never calculated**, in the list, the form, or the detail page.
5. **Owner is empty for POs created in the app**, because the form has no company field.
6. **An unknown vendor, SKU, employee, or warehouse returns 500** instead of a clear 400 message. The form avoids this by
   offering only existing records.

## 8. Not built yet

- Editing and voiding a PO.
- Creating a PO from forwarded Purchase Request items (stage 2 of the Purchase Request plan). This adds the real PO-PR link.
- Receiving goods against a PO, and a real received status (stage 3).

## Change history

| Date | Change |
|---|---|
| 2026-12-26 | Document created. |
