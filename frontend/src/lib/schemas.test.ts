import { describe, expect, it } from 'vitest'
import { accountSchema, amount, transactionSchema } from './schemas'

describe('amount', () => {
  it.each(['1', '0.0001', '12.50', '999999999999999.9999'])('accepts %s', (value) => {
    expect(amount.safeParse(value).success).toBe(true)
  })

  it.each(['', '0', '0.00', '-1', '1.00001', '1e3', '1,000', 'abc'])('rejects %j', (value) => {
    expect(amount.safeParse(value).success).toBe(false)
  })
})

it('allows a negative opening balance for money owed', () => {
  const card = { name: 'Visa', type: 'credit_card', opening_balance: '-250.75' }
  expect(accountSchema.safeParse(card).success).toBe(true)
})

it('requires an account and a category', () => {
  const result = transactionSchema.safeParse({
    type: 'expense',
    amount: '1',
    date: '2026-03-01',
    account: '',
    category: '',
    note: '',
  })
  expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(['account', 'category'])
})
