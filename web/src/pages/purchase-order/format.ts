export function formatMoney(value: string | number, currency = 'USD') {
  const n = Number(value)
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) +
    (currency ? ` ${currency}` : '')
}

export function formatDate(value: string) {
  if (!value) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(value),
  )
}
