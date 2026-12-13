import { z } from 'zod'

// Mirrors the API: DECIMAL(19,4), and amounts are always positive.
const DECIMAL = /^\d{1,15}(\.\d{1,4})?$/

export const amount = z
  .string()
  .trim()
  .regex(DECIMAL, 'Enter a number with up to 4 decimals.')
  .refine((value) => Number(value) > 0, 'Must be more than zero.')

export const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount,
  date: z.string().min(1, 'Pick a date.'),
  account: z.string().min(1, 'Pick an account.'),
  category: z.string().min(1, 'Pick a category.'),
  note: z.string().max(255, 'Keep it under 255 characters.'),
})

export const accountSchema = z.object({
  name: z.string().trim().min(1, 'Give it a name.').max(60, 'Keep it under 60 characters.'),
  type: z.enum(['cash', 'bank', 'ewallet', 'credit_card', 'savings']),
  opening_balance: z
    .string()
    .trim()
    .regex(/^-?\d{1,15}(\.\d{1,4})?$/, 'Enter a number. Use a minus sign for money owed.'),
})

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Give it a name.').max(60, 'Keep it under 60 characters.'),
  type: z.enum(['income', 'expense']),
})

export const budgetSchema = z.object({
  category: z.string().min(1, 'Pick a category.'),
  amount,
})
