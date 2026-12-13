import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useApi } from '../api/context'
import { useAccounts, useCategories, useTransactions } from '../api/hooks'
import type { Transaction } from '../api/types'
import { useDelete } from '../components/useDelete'
import { Empty, Money, PageHeader, Query } from '../components/ui'
import { dayName } from '../lib/format'
import { TransactionForm } from './TransactionForm'

const PAGE_SIZE = 20

export function Transactions() {
  const api = useApi()
  const [params, setParams] = useSearchParams()
  const transactions = useTransactions(params.toString())
  const accounts = useAccounts()
  const categories = useCategories()
  const remove = useDelete('transactions')
  const [editing, setEditing] = useState<Transaction | 'new' | null>(null)
  const [exportError, setExportError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)

  const page = Number(params.get('page') ?? 1)
  const filtered = [...params.keys()].some((key) => key !== 'page')

  /** Filters live in the URL, so a reload keeps them. */
  function setFilter(key: string, value: string) {
    // Read the address bar: a delayed search must not undo filters chosen while it waited.
    const next = new URLSearchParams(window.location.search)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  const search = params.get('search') ?? ''
  useEffect(() => {
    const input = searchRef.current
    if (input && input !== document.activeElement) input.value = search
  }, [search])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Deleting the only row on the last page leaves a page that no longer exists.
  const pageGone = page > 1 && (transactions.error as { status?: number } | null)?.status === 404
  useEffect(() => {
    if (!pageGone) return
    const next = new URLSearchParams(window.location.search)
    next.delete('page')
    setParams(next, { replace: true })
  }, [pageGone, setParams])

  async function exportCsv() {
    setExportError('')
    try {
      const filters = new URLSearchParams(params)
      filters.delete('page')
      const url = URL.createObjectURL(await api.download(`/transactions/export/?${filters}`))
      const link = Object.assign(document.createElement('a'), {
        href: url,
        download: 'transactions.csv',
      })
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setExportError((error as Error).message)
    }
  }

  const select = (key: string, label: string, options: [string | number, string][]) => (
    <label>
      <span className="label">{label}</span>
      <select
        className="input"
        value={params.get(key) ?? ''}
        onChange={(event) => setFilter(key, event.target.value)}
      >
        <option value="">All</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <>
      <PageHeader title="Transactions">
        <button className="btn" onClick={exportCsv}>
          Export CSV
        </button>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          Add transaction
        </button>
      </PageHeader>
      {exportError && (
        <p role="alert" className="mb-3 text-sm text-red">
          {exportError}
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <label className="col-span-2 lg:col-span-5">
          <span className="label">Search notes and categories</span>
          <input
            ref={searchRef}
            type="search"
            className="input"
            defaultValue={search}
            onChange={(event) => {
              const value = event.target.value
              window.clearTimeout(timer.current)
              timer.current = window.setTimeout(() => setFilter('search', value), 300)
            }}
          />
        </label>
        {(['date_from', 'date_to'] as const).map((key) => (
          <label key={key}>
            <span className="label">{key === 'date_from' ? 'From' : 'To'}</span>
            <input
              type="date"
              className="input"
              value={params.get(key) ?? ''}
              onChange={(event) => setFilter(key, event.target.value)}
            />
          </label>
        ))}
        {select('type', 'Type', [
          ['income', 'Income'],
          ['expense', 'Expense'],
        ])}
        {select(
          'account',
          'Account',
          (accounts.data ?? []).map((a) => [a.id, a.name]),
        )}
        {select(
          'category',
          'Category',
          (categories.data ?? []).map((c) => [c.id, `${c.name} (${c.type})`]),
        )}
        {filtered && (
          <div className="col-span-2 lg:col-span-5">
            <button
              className="link"
              onClick={() => {
                window.clearTimeout(timer.current)
                if (searchRef.current) searchRef.current.value = ''
                setParams({}, { replace: true })
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      <Query query={transactions}>
        {({ results, count, next, previous }) =>
          results.length === 0 ? (
            <Empty>
              {filtered ? 'Nothing matches these filters.' : 'No transactions recorded yet.'}
            </Empty>
          ) : (
            <>
              <ul className="border-t border-ink">
                {results.map((row) => (
                  <li
                    key={row.id}
                    className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-b border-rule py-3 md:grid-cols-[6.5rem_1fr_7rem_auto_6rem] md:items-baseline"
                  >
                    <p className="order-3 text-xs text-faded md:order-none md:text-sm">
                      {dayName(row.date)}
                    </p>
                    <div className="order-1 min-w-0 md:order-none">
                      <p className="truncate text-sm font-medium">{row.category_name}</p>
                      {row.note && <p className="truncate text-xs text-faded">{row.note}</p>}
                    </div>
                    <p className="hidden truncate text-sm text-faded md:block">
                      {row.account_name}
                    </p>
                    <p
                      className={`order-2 text-right text-sm md:order-none md:min-w-32 ${
                        row.type === 'income' ? 'text-green' : ''
                      }`}
                    >
                      <span className="font-mono">{row.type === 'income' ? '+' : '−'}</span>
                      <Money value={row.amount} />
                    </p>
                    <p className="order-4 flex justify-end gap-3 md:order-none">
                      <button className="link" onClick={() => setEditing(row)}>
                        Edit
                      </button>
                      <button
                        className="link"
                        onClick={() =>
                          remove.ask(row.id, `${row.category_name} on ${dayName(row.date)}`)
                        }
                      >
                        Delete
                      </button>
                    </p>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 py-3 text-sm text-faded">
                <p>
                  {count} {count === 1 ? 'entry' : 'entries'}, page {page} of{' '}
                  {Math.max(1, Math.ceil(count / PAGE_SIZE))}
                </p>
                <div className="flex gap-2">
                  <button
                    className="btn"
                    disabled={!previous}
                    onClick={() => setFilter('page', String(page - 1))}
                  >
                    Previous
                  </button>
                  <button
                    className="btn"
                    disabled={!next}
                    onClick={() => setFilter('page', String(page + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )
        }
      </Query>

      {editing && (
        <TransactionForm
          transaction={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {remove.dialog}
    </>
  )
}
