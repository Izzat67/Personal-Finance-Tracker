import type { AccountType } from '../api/types'

/** "12.5000" from the API becomes "12.5" in a form, without going through a float. */
export function trimDecimal(value: string): string {
  return value.replace(/\.0+$|(\.\d*?)0+$/, '$1')
}

export function formatMoney(value: string | number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value))
}

/** Local calendar date as YYYY-MM-DD. toISOString() would shift it to UTC. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function currentMonth(now = new Date()): string {
  return today(now).slice(0, 7)
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number)
  return currentMonth(new Date(year, index - 1 + by, 1))
}

export function monthName(month: string, style: 'long' | 'short' = 'long'): string {
  const [year, index] = month.split('-').map(Number)
  return new Date(year, index - 1, 1).toLocaleDateString(undefined, {
    month: style,
    year: style === 'long' ? 'numeric' : undefined,
  })
}

export function dayName(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const ACCOUNT_ICONS: Record<AccountType, string> = {
  cash: '💵',
  bank: '🏦',
  ewallet: '📱',
  credit_card: '💳',
  savings: '🐷',
}

export const ACCOUNT_TYPES: Record<AccountType, string> = {
  cash: 'Cash',
  bank: 'Bank',
  ewallet: 'E-Wallet',
  credit_card: 'Credit card',
  savings: 'Savings',
}
