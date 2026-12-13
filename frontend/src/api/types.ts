export type Flow = 'income' | 'expense'
export type AccountType = 'cash' | 'bank' | 'ewallet' | 'credit_card' | 'savings'

/** Money arrives as a decimal string so no precision is lost on the way. */
export type Money = string

export interface Profile {
  currency: string
}

export interface Account {
  id: number
  name: string
  type: AccountType
  opening_balance: Money
  current_balance: Money
  is_archived: boolean
}

export interface Category {
  id: number
  name: string
  type: Flow
  is_archived: boolean
  is_default: boolean
  excluded_from_reports: boolean
}

export interface Transaction {
  id: number
  type: Flow
  amount: Money
  date: string
  account: number
  account_name: string
  category: number
  category_name: string
  note: string
}

export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Budget {
  id: number
  category: number
  category_name: string
  month: string
  amount: Money
  spent: Money
  remaining: Money
  percent: number
}

export interface Summary {
  income: Money
  expense: Money
  net: Money
}

export interface CategoryTotal {
  category: number
  name: string
  total: Money
}

export interface TrendPoint {
  month: string
  income: Money
  expense: Money
}
