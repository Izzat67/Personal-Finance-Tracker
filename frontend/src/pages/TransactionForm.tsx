import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import { useAccounts, useCategories } from '../api/hooks'
import type { Account, Category, Transaction } from '../api/types'
import { AccountFields } from '../components/AccountFields'
import { useSave } from '../components/useSave'
import { Field, FormActions, Modal, Query } from '../components/ui'
import { today, trimDecimal } from '../lib/format'
import { transactionSchema } from '../lib/schemas'

interface Props {
  transaction?: Transaction
  onClose: () => void
}

function Fields({
  transaction,
  onClose,
  accounts,
  categories,
}: Props & { accounts: Account[]; categories: Category[] }) {
  const form = useForm<z.infer<typeof transactionSchema>>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: transaction?.type ?? 'expense',
      amount: transaction ? trimDecimal(transaction.amount) : '',
      date: transaction?.date ?? today(),
      account: String(transaction?.account ?? accounts[0]?.id ?? ''),
      category: String(transaction?.category ?? ''),
      note: transaction?.note ?? '',
    },
  })
  const { save, busy, error } = useSave(form, 'transactions', transaction?.id, onClose)
  const { errors } = form.formState
  const type = useWatch({ control: form.control, name: 'type' })
  const choices = categories.filter(
    (c) => c.type === type && (!c.is_archived || c.id === transaction?.category),
  )

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit((values) =>
        save({ ...values, account: Number(values.account), category: Number(values.category) }),
      )}
    >
      <fieldset className="grid grid-cols-2 overflow-hidden rounded-lg border border-blue text-sm">
        <legend className="sr-only">Type</legend>
        {(['expense', 'income'] as const).map((value) => (
          <label
            key={value}
            className="cursor-pointer py-2 text-center capitalize has-checked:bg-blue has-checked:text-on-fill has-focus-visible:underline"
          >
            <input
              type="radio"
              value={value}
              className="sr-only"
              {...form.register('type', { onChange: () => form.setValue('category', '') })}
            />
            {value}
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount" error={errors.amount?.message}>
          <input
            className="input font-mono"
            inputMode="decimal"
            autoFocus
            {...form.register('amount')}
          />
        </Field>
        <Field label="Date" error={errors.date?.message}>
          <input type="date" className="input" {...form.register('date')} />
        </Field>
      </div>
      <Field label="Account" error={errors.account?.message}>
        <select className="input" {...form.register('account')}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Category" error={errors.category?.message}>
        <select className="input" {...form.register('category')}>
          <option value="">Choose one</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note" error={errors.note?.message}>
        <input className="input" {...form.register('note')} />
      </Field>
      {error && <p className="text-sm text-red">{error}</p>}
      <FormActions busy={busy} onCancel={onClose} />
    </form>
  )
}

function NoAccount({ onClose }: { onClose: () => void }) {
  const [adding, setAdding] = useState(false)

  // Saving refreshes the accounts, which swaps this for the transaction fields.
  if (adding) return <AccountFields onClose={() => setAdding(false)} />

  return (
    <div className="space-y-4 text-sm">
      <p>You need an account before you can record a transaction.</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          Add account
        </button>
      </div>
    </div>
  )
}

export function TransactionForm(props: Props) {
  const accounts = useAccounts()
  const categories = useCategories()

  return (
    <Modal
      title={props.transaction ? 'Edit transaction' : 'New transaction'}
      onClose={props.onClose}
    >
      <Query query={accounts}>
        {(accountRows) => {
          // Archived choices are hidden, except the one this row already uses.
          const usable = accountRows.filter(
            (a) => !a.is_archived || a.id === props.transaction?.account,
          )
          if (!usable.length) return <NoAccount onClose={props.onClose} />
          return (
            <Query query={categories}>
              {(categoryRows) => <Fields {...props} accounts={usable} categories={categoryRows} />}
            </Query>
          )
        }}
      </Query>
    </Modal>
  )
}
