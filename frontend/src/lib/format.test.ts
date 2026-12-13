import { expect, it } from 'vitest'
import { toApiError } from '../api/client'
import { currentMonth, shiftMonth, today, trimDecimal } from './format'

it('uses the local calendar date, not UTC', () => {
  expect(today(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
  expect(currentMonth(new Date(2026, 11, 31, 23, 30))).toBe('2026-12')
})

it('moves across year boundaries', () => {
  expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
})

it('maps API validation errors onto form fields', () => {
  const error = toApiError(400, { name: ['You already have an account with this name.'] })
  expect(error.fields.name).toBe('You already have an account with this name.')
  expect(error.message).toBe(error.fields.name)
  expect(toApiError(409, { detail: 'Archive it instead.' }).message).toBe('Archive it instead.')
})

it.each([
  ['100.0000', '100'],
  ['12.5000', '12.5'],
  ['0.0001', '0.0001'],
  ['-300.0000', '-300'],
  ['999999999999999.9999', '999999999999999.9999'],
])('shows %s in a form as %s', (api, shown) => {
  expect(trimDecimal(api)).toBe(shown)
})
