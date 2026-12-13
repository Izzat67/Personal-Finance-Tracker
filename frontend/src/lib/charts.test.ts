import { expect, it } from 'vitest'
import { topCategories } from './charts'

const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    category: i,
    name: `c${i}`,
    total: `${count - i}.0000`,
  }))

it('keeps a short list as it is', () => {
  expect(topCategories(rows(7))).toHaveLength(7)
})

it('folds the tail so the bars still add up to the total', () => {
  const slices = topCategories(rows(10))
  expect(slices).toHaveLength(7)
  expect(slices.at(-1)).toEqual({ name: 'Everything else', total: 10 })
  expect(slices.reduce((sum, slice) => sum + slice.total, 0)).toBe(55)
})
