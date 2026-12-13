import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useProfile, useSpending, useSummary, useTrend } from '../api/hooks'
import type { CategoryTotal, Summary, TrendPoint } from '../api/types'
import { MonthPicker } from '../components/MonthPicker'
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
const compact = new Intl.NumberFormat(undefined, { notation: 'compact' })

function Figures({ income, expense, net }: Summary) {
  const figures = [
    ['Income', income, ''],
    ['Expenses', expense, ''],
    ['Net savings', net, Number(net) < 0 ? 'text-red' : 'text-green'],
  ]
  return (
    <dl className="grid border-b border-ink sm:grid-cols-3 sm:divide-x sm:divide-rule">
      {figures.map(([label, value, colour]) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-3 border-b border-rule py-3 last:border-0 sm:block sm:border-0 sm:px-4 sm:first:pl-0"
        >
          <dt className="text-sm text-faded">{label}</dt>
          <dd className="sm:mt-1">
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
          fill="var(--expense)"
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

function TrendChart({ points, currency }: { points: TrendPoint[]; currency: string }) {
  const data = points.map((point) => ({
    month: monthName(point.month, 'short'),
    Income: Number(point.income),
    Expenses: Number(point.expense),
  }))
  return (
    <>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--rule)" />
          <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={{ stroke: 'var(--ink)' }} />
          <YAxis
            tick={axis}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(value: number) => compact.format(value)}
          />
          <Tooltip {...tooltip} formatter={(value) => formatMoney(Number(value), currency)} />
          <Legend
            iconType="square"
            itemSorter={null}
            formatter={(name) => <span style={{ color: 'var(--ink)' }}>{name}</span>}
          />
          <Bar
            dataKey="Income"
            isAnimationActive={false}
            fill="var(--income)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
          />
          <Bar
            dataKey="Expenses"
            isAnimationActive={false}
            fill="var(--expense)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-faded">Show as a table</summary>
        <table className="mt-2 w-full text-right">
          <thead>
            <tr className="border-b border-ink text-xs text-faded">
              <th className="py-1 text-left font-medium">Month</th>
              <th className="py-1 font-medium">Income</th>
              <th className="py-1 font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.month} className="border-b border-rule">
                <td className="py-1 text-left">{monthName(point.month)}</td>
                <td>
                  <Money value={point.income} />
                </td>
                <td>
                  <Money value={point.expense} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}

export function Dashboard() {
  const [month, setMonth] = useState(currentMonth)
  const summary = useSummary(month)
  const spending = useSpending(month)
  const trend = useTrend(month)
  const currency = useProfile().data?.currency ?? 'MYR'

  return (
    <>
      <PageHeader title="Overview">
        <MonthPicker month={month} onChange={setMonth} />
      </PageHeader>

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

      <section className="mt-10">
        <h2 className="mb-3 font-serif text-lg">Six months to {monthName(month)}</h2>
        <Query query={trend}>
          {(points) =>
            points.some((p) => Number(p.income) || Number(p.expense)) ? (
              <TrendChart points={points} currency={currency} />
            ) : (
              <Empty>Nothing to compare yet. Add a few transactions first.</Empty>
            )
          }
        </Query>
      </section>
    </>
  )
}
