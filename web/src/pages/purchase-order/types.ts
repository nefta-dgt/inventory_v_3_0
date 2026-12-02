export interface PurchaseOrderListItem {
  po_id: string
  pr_id?: string | null
  status?: 'received' | 'unreceived' | string | null
  order_date: string
  currency: string
  ex_rate: string
  company: string | null
  payment_method: string | null
  purchase_type: string | null
  ship_to: string | null
  remarks: string | null
  vendor_name: string
  employee_name: string | null
  destination_name: string | null
  total: string
}

export interface PurchaseOrderLine {
  pod_id: string
  sku_id: string
  sku_name: string
  uom: string
  qty: string
  unit_price: string
  remarks: string | null
  item_date: string | null
  category: string | null
  item_name: string | null
  list_price: string | null
  tax_type: string | null
}

export interface PurchaseOrderFee {
  fee_id: string
  category: string
  nominal: string
  inc_cogs: boolean
}

export interface PurchaseOrderDetail extends PurchaseOrderListItem {
  employee_id: string | null
  vendor_id: string
  header_info: string | null
  destination: string | null
  note_ppn: string | null
  payment_terms: string | null
  note_warranty: string | null
  note_installation: string | null
  lines: PurchaseOrderLine[]
  other_fees: PurchaseOrderFee[]
}

export interface FormOptions {
  vendors: { vendor_id: string; vendor_name: string }[]
  employees: { employee_id: string; full_name: string }[]
  warehouses: { warehouse_id: string; warehouse_name: string }[]
  skus: { sku_id: string; sku_name: string; uom: string; category_code: string | null }[]
}

export const PURCHASE_TYPES = ['Goods', 'Service', 'Asset'] as const
export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Credit Term', 'Company Card'] as const
