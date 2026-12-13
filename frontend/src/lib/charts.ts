import type { CategoryTotal } from '../api/types'

export interface Slice {
  name: string
  total: number
}

/** The largest categories, with the rest folded into one "Everything else" bar. */
export function topCategories(rows: CategoryTotal[], keep = 6): Slice[] {
  const slices = rows.map((row) => ({ name: row.name, total: Number(row.total) }))
  if (slices.length <= keep + 1) return slices
  const rest = slices.slice(keep).reduce((sum, slice) => sum + slice.total, 0)
  return [...slices.slice(0, keep), { name: 'Everything else', total: rest }]
}
