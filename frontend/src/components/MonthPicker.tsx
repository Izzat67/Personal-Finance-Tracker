import { monthName, shiftMonth } from '../lib/format'

// Buttons rather than <input type="month">, which Firefox and Safari do not support.
export function MonthPicker({
  month,
  onChange,
}: {
  month: string
  onChange: (month: string) => void
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        className="btn"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        ←
      </button>
      <span className="w-36 text-center text-sm font-medium">{monthName(month)}</span>
      <button
        className="btn"
        aria-label="Next month"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        →
      </button>
    </div>
  )
}
