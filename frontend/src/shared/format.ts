import type { Money } from './http'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** "89.90" → "R$ 89,90". Display only: never do arithmetic on the result. */
export function formatMoney(amount: Money | null): string {
  return amount === null ? '—' : brl.format(Number(amount))
}

/** "2026-11-01" → "01/11/2026", without time-zone shifts. */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return `${d}/${m}/${y}`
}

/** Today as YYYY-MM-DD in the user's own time zone. */
export function today(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
