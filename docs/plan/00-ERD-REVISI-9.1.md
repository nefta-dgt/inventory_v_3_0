# INVENTORY v.3.0 REVISI - 9 ERD (final, before migration)

## Daftar nilai (enum)

- **Purchase Category List:** `Rental`, `Manufacture`, `Office`
- **Origin List:** `PO_first`, `GRD_first`
- **Purchase Type List:** `Debt`, `Cash`, `Temporary Debt`
- **Request Status List:** `pending`, `approved`, `declined`, `cancelled`
- **Line Status List:** `active`, `cancelled`

## Purchase Request

### purchase_request

| Key | Kolom |
|---|---|
| PK | pr_id |
|  | created_at |
| FK | user_id |
|  | date (date) |
|  | origin (enum, planned) |
|  | pic (varchar) |
|  | status (enum) |
| FK | decided_by |
|  | decided_at |
|  | remarks (nullable) |
|  | fulfilment_status (derived) |

**Catatan:** status overwritten on change; history is in change_log pic may be "nobody / unknown" pending editable; after approval no edits, only cancel fulfilment: not_ordered, ordered, awaiting_po, partially_received, received, over (active lines only)

### purchase_request_detail

| Key | Kolom |
|---|---|
| PK | prd_id |
| FK | pr_id |
|  | item_description (varchar) |
|  | qty (num 14,3) |
|  | unit (varchar) |
|  | remarks (nullable) |
|  | status (enum) |
|  | ordered_qty (derived) |
|  | received_qty (derived) |

**Catatan:** status: active or cancelled. A line can be cancelled only when no POD or GRD is under it. All lines cancelled = header cancelled. Header stays approved when only some lines are cancelled

### change_log (still being considered)

| Key | Kolom |
|---|---|
| PK | log_id |
|  | table_name |
|  | record_id |
|  | action |
|  | field |
|  | old_value |
|  | new_value |
| FK | changed_by |
|  | changed_at |
|  | reason |

**Catatan:** action: status_change, edit, cancel, void logs request status and line cancels, origin and PIC edits, PO vendor edits, voids. Append-only

## Purchase Order

### purchase_order

| Key | Kolom |
|---|---|
| PK | po_id |
|  | created_at |
| FK | user_id |
| FK | vendor_id |
|  | owner_id |
|  | company (varchar) |
|  | purchase_type (enum) |
|  | payment_method (varchar) |
|  | date (date) |
|  | ship_to (varchar) |
|  | currency (varchar) |
|  | exchange_rate (num 12,6) |
|  | purchase_category (enum) |
|  | status (derived) |
|  | voided_at / by / reason |

**Catatan:** vendor may be the "unknown vendor" row status rolled up from PODs: over, received, unreceived, partial (in this order)

### purchase_order_detail

| Key | Kolom |
|---|---|
| PK | pod_id |
| FK | po_id |
| FK | prd_id (required) |
| FK | sku_id (nullable) |
|  | item_description (varchar) |
|  | qty (num 14,3) |
|  | unit (varchar) |
|  | unit_price (num 14,4) |
|  | remarks (nullable) |
|  | idr_unit_value (derived) |
|  | received_status (derived) |

**Catatan:** idr_unit_value = unit_price * exchange_rate R = sum of GRD qty with this pod_id, Q = qty R=0 unreceived, 0<R<Q partial, R=Q received, R>Q over

### purchase_order_other_fee

| Key | Kolom |
|---|---|
| PK | fee_id |
| FK | po_id |
|  | category (varchar) |
|  | nominal (num 14,4) |
|  | inc_cogs (boolean) |
|  | created_at |

## Goods Received

### goods_received

| Key | Kolom |
|---|---|
| PK | gr_id |
|  | created_at |
| FK | user_id |
| FK | vendor_id |
| FK | po_id (nullable) |
|  | date (date) |
|  | status (derived) |
|  | voided_at / by / reason |

**Catatan:** status = waiting_po: po_id is empty status = po_linked: po_id is set one GR links to only one PO

### goods_received_detail

| Key | Kolom |
|---|---|
| PK | grd_id |
| FK | gr_id |
| FK | pod_id (nullable) |
| FK | prd_id (nullable) |
|  | item_description (varchar) |
|  | qty (num 14,3) |
|  | unit (varchar) |
| FK | warehouse_id |

**Catatan:** needs a pod_id or a prd_id; prd_id is cleared when the PO is created. Unit must equal the POD unit; sum of GRD qty = POD qty per pod_id

### goods_received_valuation (still being considered)

| Key | Kolom |
|---|---|
| PK | grv_id |
|  | created_at |
| FK | user_id (approver) |
| FK | grd_id |
|  | received_unit_value |
|  | remarks (nullable) |
|  | reversed_at (still being considered) |
|  | reversed_by (still being considered) |
|  | reversed_reason (still being considered) |

**Catatan:** one row in force per grd (reversed_at empty) admin decides the value; the suggested value is only a default

## Inventory

### inbound

| Key | Kolom |
|---|---|
| PK | ib_id |
| FK | grd_id |
| FK | warehouse_id |
| FK | sku_id |
|  | qty (num 14,3) |
| FK | user_id |
|  | created_at |
|  | voided_at / by / reason |

**Catatan:** locked while its grd has a grv in force

### outbound

| Key | Kolom |
|---|---|
| PK | ob_id |
| FK | sku_id |
| FK | warehouse_id |
| FK | user_id |
|  | created_at |
|  | qty (num 14,3) |
|  | remarks (nullable) |
|  | voided_at / by / reason |

### stock_movement

| Key | Kolom |
|---|---|
| PK | movement_id |
|  | movement_type |
| FK | sku_id |
| FK | warehouse_id |
|  | qty_delta |
|  | ref_id |
|  | movement_date |
| FK | user_id |

**Catatan:** append-only; voiding reverses rows here, nothing is deleted

### inbound_valuation

| Key | Kolom |
|---|---|
| PK | ibv_id |
|  | created_at |
| FK | user_id (approver) |
| FK | ib_id |
|  | sku_unit_value |
|  | remarks (nullable) |
|  | reversed_at |
|  | reversed_by |
|  | reversed_reason |

**Catatan:** created together with its grv one row in force per ib_id

## Maintenance

### expenses_maintenance (still being considered)

| Key | Kolom |
|---|---|
| PK | exm_id |
| FK | grd_id |
| FK | user_id |
|  | created_at |
|  | qty (num 14,3) |
|  | unit (varchar) |
|  | object (varchar) |
|  | remarks (nullable) |
|  | unit_cost (derived) |
|  | total_cost (derived) |
|  | voided_at / by / reason |

**Catatan:** unit_cost = received_unit_value of the grv in force; total_cost = unit_cost * qty

### goods_usage_maintenance

| Key | Kolom |
|---|---|
| PK | gsm_id |
| FK | ob_id (unique) |
|  | pic (varchar) |
|  | object (varchar) |
|  | remarks (nullable) |

**Catatan:** created together with its outbound

### outbound_valuation

| Key | Kolom |
|---|---|
| PK | gsv_id |
|  | created_at |
| FK | user_id |
| FK | ob_id |
|  | value_per_unit (nullable) |

**Catatan:** frozen once written; empty until the goods are valued

### current_value (view)

| Key | Kolom |
|---|---|
|  | sku_id |
|  | warehouse_id |
|  | current_stock |
|  | valued_stock |
|  | unvalued_stock |
|  | avg_cost (sav in force) |
|  | value = valued x avg_cost |
|  | latest_purchase_price |

## Relasi

Disusun dari nama kolom FK, bukan dari garis pada diagram.

| Kolom FK | Tabel tujuan |
|---|---|
| purchase_request_detail.pr_id | purchase_request |
| purchase_order_detail.po_id | purchase_order |
| purchase_order_detail.prd_id | purchase_request_detail |
| purchase_order_other_fee.po_id | purchase_order |
| goods_received.po_id | purchase_order |
| goods_received_detail.gr_id | goods_received |
| goods_received_detail.pod_id | purchase_order_detail |
| goods_received_detail.prd_id | purchase_request_detail |
| goods_received_valuation.grd_id | goods_received_detail |
| inbound.grd_id | goods_received_detail |
| inbound_valuation.ib_id | inbound |
| expenses_maintenance.grd_id | goods_received_detail |
| goods_usage_maintenance.ob_id | outbound |
| outbound_valuation.ob_id | outbound |

## Keterangan umum

Seeded values: pic "nobody / unknown" on requests; vendor "unknown vendor". Italic statuses are derived. Documents are voided, never deleted.
