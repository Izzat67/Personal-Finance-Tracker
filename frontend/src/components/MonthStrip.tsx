import { currentMonth, monthName, shiftMonth } from '../lib/format'

/** A year of months, so any of them is one click away. */
export function MonthStrip({
  month,
  onChange,
}: {
  month: string
  onChange: (month: string) => void
}) {
  const year = month.slice(0, 4)
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)

  return (
    <div className="mb-6 rounded-xl border border-rule p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          className="btn"
          aria-label="Previous year"
          onClick={() => onChange(shiftMonth(month, -12))}
        >
          ←
        </button>
        <p className="font-medium" aria-live="polite">
          {monthName(month)}
        </p>
        <button
          className="btn"
          aria-label="Next year"
          onClick={() => onChange(shiftMonth(month, 12))}
        >
          →
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-12">
        {months.map((value) => (
          <button
            key={value}
            aria-pressed={value === month}
            className={`cursor-pointer rounded-lg py-2 text-sm hover:bg-tint aria-pressed:bg-blue aria-pressed:text-on-fill ${
              value === currentMonth() ? 'font-medium text-blue' : ''
            }`}
            onClick={() => onChange(value)}
          >
            {monthName(value, 'short')}
          </button>
        ))}
      </div>
    </div>
  )
}
