// Master data used by purchase orders. Every kind has the same pages and rules; only the fields differ.

export type MasterKind = 'vendors' | 'owners' | 'ship-tos' | 'cost-of-accounting'

export interface MasterRow {
  id: string
  isActive: boolean
  used: boolean // already on a PO or other data: it can be deactivated, not deleted
  values: Record<string, string>
}

export interface MasterField {
  key: string
  label: string
  max: number
  optional?: boolean
  long?: boolean // address and remarks
  choices?: readonly string[]
  inTable?: boolean
}

export interface MasterConfig {
  title: string
  single: string
  description: string
  idLabel?: string // shown as a column, and typed by the user when typedId is set
  typedId?: boolean
  fields: MasterField[] // the first field is the name
}

export const MASTERS: Record<MasterKind, MasterConfig> = {
  vendors: {
    title: 'Vendor',
    single: 'vendor',
    description: 'Suppliers that purchase orders are sent to.',
    idLabel: 'Code',
    fields: [
      { key: 'name', label: 'Vendor Name', max: 150, inTable: true },
      { key: 'type', label: 'Type', max: 20, optional: true, inTable: true },
      { key: 'contact', label: 'Contact Name', max: 100, optional: true, inTable: true },
      { key: 'phone', label: 'Phone', max: 60, optional: true, inTable: true },
      { key: 'email', label: 'Email', max: 150, optional: true, inTable: true },
      { key: 'address', label: 'Address', max: 2000, optional: true, long: true },
      { key: 'remarks', label: 'Remarks', max: 2000, optional: true, long: true },
    ],
  },
  owners: {
    title: 'Owner',
    single: 'owner',
    description: 'Companies that purchase orders are issued for.',
    fields: [
      { key: 'name', label: 'Name', max: 150, inTable: true },
      { key: 'npwp', label: 'NPWP', max: 30, inTable: true },
      { key: 'phone', label: 'Phone', max: 60, inTable: true },
      { key: 'address', label: 'Address', max: 2000, long: true, inTable: true },
    ],
  },
  'ship-tos': {
    title: 'Ship To',
    single: 'address',
    description: 'Delivery addresses for purchase orders.',
    fields: [
      { key: 'name', label: 'Address Name', max: 150, inTable: true },
      { key: 'type', label: 'Type', max: 20, choices: ['workshop', 'other'], inTable: true },
      { key: 'address', label: 'Address', max: 2000, long: true, inTable: true },
    ],
  },
  'cost-of-accounting': {
    title: 'Cost of Accounting',
    single: 'account',
    description: 'Accounts used for purchase order items and other fees.',
    idLabel: 'COA ID',
    typedId: true,
    fields: [
      { key: 'name', label: 'Name', max: 150, inTable: true },
      { key: 'category1', label: 'Category 1', max: 150, inTable: true },
      { key: 'category2', label: 'Category 2', max: 150, inTable: true },
      { key: 'category3', label: 'Category 3', max: 150, inTable: true },
      { key: 'remarks', label: 'Remarks', max: 2000, optional: true, long: true },
    ],
  },
}
