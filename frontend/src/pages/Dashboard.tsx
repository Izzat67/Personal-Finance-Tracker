import { useState } from 'react'
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useProfile, useSpending, useSummary } from '../api/hooks'
import type { CategoryTotal, Summary } from '../api/types'
import { MonthStrip } from '../components/MonthStrip'
import { Empty, Money, PageHeader, Query } from '../components/ui'
import { topCategories } from '../lib/charts'
import { currentMonth, formatMoney, monthName } from '../lib/format'

const axis = { fill: 'var(--faded)', fontSize: 12 }
const tooltip = {
  contentStyle: { background: 'var(--sheet)', border: '1px solid var(--ink)', fontSize: 13 },
  labelStyle: { color: 'var(--ink)' },
  itemStyle: { color: 'var(--ink)' },
  cursor: { fill: 'var(--rule)', opacity: 0.4 },
}

function Figures({ income, expense, net }: Summary) {
  const figures = [
    ['Income', income, ''],
    ['Expenses', expense, ''],
    ['Net savings', net, Number(net) < 0 ? 'text-red' : 'text-blue'],
  ]
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {figures.map(([label, value, colour]) => (
        <div key={label} className="rounded-xl border border-rule bg-tint px-4 py-3">
          <dt className="text-sm text-faded">{label}</dt>
          <dd className="mt-1">
            <Money value={value} className={`text-xl font-medium lg:text-2xl ${colour}`} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

function SpendingChart({ rows, currency }: { rows: CategoryTotal[]; currency: string }) {
  const data = topCategories(rows)
  return (
    <ResponsiveContainer width="100%" height={data.length * 40 + 10}>
      <BarChart data={data} layout="vertical" margin={{ right: 90 }}>
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={120}
          tick={axis}
          tickLine={false}
          axisLine={{ stroke: 'var(--ink)' }}
        />
        <Tooltip {...tooltip} formatter={(value) => formatMoney(Number(value), currency)} />
        <Bar
          dataKey="total"
          name="Spent"
          fill="var(--blue)"
          barSize={18}
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="total"
            position="right"
            fill="var(--ink)"
            fontSize={12}
            formatter={(value) => formatMoney(Number(value), currency)}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function Dashboard() {
  const [month, setMonth] = useState(currentMonth)
  const summary = useSummary(month)
  const spending = useSpending(month)
  const currency = useProfile().data?.currency ?? 'MYR'

  return (
    <>
      <PageHeader title="Overview">
        <button className="btn" onClick={() => setMonth(currentMonth())}>
          This month
        </button>
      </PageHeader>

      <MonthStrip month={month} onChange={setMonth} />

      <Query query={summary}>{(data) => <Figures {...data} />}</Query>

      <section className="mt-8">
        <h2 className="mb-3 font-serif text-lg">Where the money went</h2>
        <Query query={spending}>
          {(rows) =>
            rows.length ? (
              <SpendingChart rows={rows} currency={currency} />
            ) : (
              <Empty>No spending recorded for {monthName(month)}.</Empty>
            )
          }
        </Query>
      </section>
    </>
  )
}
