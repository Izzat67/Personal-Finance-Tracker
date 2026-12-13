import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { useBudgets, useCategories } from '../api/hooks'
import type { Budget, Category } from '../api/types'
import { MonthStrip } from '../components/MonthStrip'
import { useDelete } from '../components/useDelete'
import { useSave } from '../components/useSave'
import { Empty, Field, FormActions, Modal, Money, PageHeader, Query } from '../components/ui'
import { currentMonth, monthName, trimDecimal } from '../lib/format'
import { budgetSchema } from '../lib/schemas'

function BudgetForm({
  budget,
  month,
  categories,
  onClose,
}: {
  budget?: Budget
  month: string
  categories: Category[]
  onClose: () => void
}) {
  const form = useForm<z.infer<typeof budgetSchema>>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      category: String(budget?.category ?? ''),
      amount: budget ? trimDecimal(budget.amount) : '',
    },
  })
  const { save, busy, error } = useSave(form, 'budgets', budget?.id, onClose)
  const { errors } = form.formState

  return (
    <Modal title={`Budget for ${monthName(month)}`} onClose={onClose}>
      <form
        noValidate
        className="space-y-3"
        onSubmit={form.handleSubmit((values) =>
          save({ month, amount: values.amount, category: Number(values.category) }),
        )}
      >
        <Field label="Category" error={errors.category?.message}>
          <select className="input" {...form.register('category')}>
            <option value="">Choose one</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Monthly limit" error={errors.amount?.message}>
          <input className="input font-mono" inputMode="decimal" {...form.register('amount')} />
        </Field>
        {error && <p className="text-sm text-red">{error}</p>}
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}

function Bar({ percent, label }: { percent: number; label: string }) {
  const colour = percent > 100 ? 'bg-red' : percent >= 80 ? 'bg-amber' : 'bg-blue'
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percent, 100)}
      aria-valuetext={`${percent}% used`}
      className="my-2 h-2 overflow-hidden rounded-full bg-rule"
    >
      <div
        className={`h-full rounded-full ${colour}`}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  )
}

export function Budgets() {
  const [month, setMonth] = useState(currentMonth)
  const budgets = useBudgets(month)
  const categories = useCategories()
  const remove = useDelete('budgets')
  const [editing, setEditing] = useState<Budget | 'new' | null>(null)

  // Offer spending categories without a budget yet, plus the one being edited.
  const current = editing === 'new' ? undefined : editing?.category
  const used = new Set(budgets.data?.map((b) => b.category))
  const available = (categories.data ?? []).filter(
    (c) =>
      c.type === 'expense' &&
      !c.excluded_from_reports &&
      (c.id === current || (!c.is_archived && !used.has(c.id))),
  )

  return (
    <>
      <PageHeader title="Budgets">
        <button className="btn" onClick={() => setMonth(currentMonth())}>
          This month
        </button>
        <button
          className="btn btn-primary"
          disabled={!categories.data || !budgets.data}
          onClick={() => setEditing('new')}
        >
          Set budget
        </button>
      </PageHeader>

      <MonthStrip month={month} onChange={setMonth} />

      <Query query={budgets}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty>No budgets for {monthName(month)}.</Empty>
          ) : (
            <ul>
              {rows.map((row) => (
                <li key={row.id} className="border-b border-rule py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <p className="font-medium">{row.category_name}</p>
                    <p className="text-sm">
                      <Money value={row.spent} /> <span className="text-faded">of</span>{' '}
                      <Money value={row.amount} />
                    </p>
                  </div>
                  <Bar percent={row.percent} label={row.category_name} />
                  <div className="flex items-baseline justify-between gap-4">
                    {row.percent > 100 ? (
                      <p className="text-sm font-medium text-red">
                        Over by <Money value={-Number(row.remaining)} />
                      </p>
                    ) : (
                      <p className="text-sm text-faded">
                        <Money value={row.remaining} /> left
                      </p>
                    )}
                    <div className="flex gap-3">
                      <button className="link" onClick={() => setEditing(row)}>
                        Edit
                      </button>
                      <button
                        className="link"
                        onClick={() => remove.ask(row.id, `The ${row.category_name} budget`)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Query>

      {editing && (
        <BudgetForm
          budget={editing === 'new' ? undefined : editing}
          month={month}
          categories={available}
          onClose={() => setEditing(null)}
        />
      )}
      {remove.dialog}
    </>
  )
}
