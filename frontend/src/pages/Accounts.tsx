import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { useAccounts, useWrite } from '../api/hooks'
import type { Account } from '../api/types'
import { useDelete } from '../components/useDelete'
import { useSave } from '../components/useSave'
import { Empty, Field, FormActions, Modal, Money, PageHeader, Query } from '../components/ui'
import { ACCOUNT_TYPES, trimDecimal } from '../lib/format'
import { accountSchema } from '../lib/schemas'

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const form = useForm<z.infer<typeof accountSchema>>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: account?.name ?? '',
      type: account?.type ?? 'bank',
      opening_balance: account ? trimDecimal(account.opening_balance) : '0',
    },
  })
  const { save, busy, error } = useSave(form, 'accounts', account?.id, onClose)
  const { errors } = form.formState

  return (
    <Modal title={account ? 'Edit account' : 'New account'} onClose={onClose}>
      <form onSubmit={form.handleSubmit(save)} className="space-y-3" noValidate>
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoFocus {...form.register('name')} />
        </Field>
        <Field label="Type">
          <select className="input" {...form.register('type')}>
            {Object.entries(ACCOUNT_TYPES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Opening balance" error={errors.opening_balance?.message}>
          <input
            className="input font-mono"
            inputMode="decimal"
            {...form.register('opening_balance')}
          />
        </Field>
        {error && <p className="text-sm text-red">{error}</p>}
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  )
}

export function Accounts() {
  const accounts = useAccounts()
  const write = useWrite()
  const remove = useDelete('accounts')
  const [editing, setEditing] = useState<Account | 'new' | null>(null)

  return (
    <>
      <PageHeader title="Accounts">
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          Add account
        </button>
      </PageHeader>
      {write.error && (
        <p role="alert" className="mb-3 text-sm text-red">
          {write.error.message}
        </p>
      )}

      <Query query={accounts}>
        {(rows) => {
          if (!rows.length) return <Empty>No accounts yet. Add one to start recording.</Empty>
          const total = rows
            .filter((row) => !row.is_archived)
            .reduce((sum, row) => sum + Number(row.current_balance), 0)
          return (
            <>
              <ul>
                {rows.map((row) => (
                  <li key={row.id} className="border-b border-rule py-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className={row.is_archived ? 'text-faded' : 'font-medium'}>{row.name}</p>
                      <Money
                        value={row.current_balance}
                        className={Number(row.current_balance) < 0 ? 'text-red' : ''}
                      />
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-4">
                      <p className="text-xs text-faded">
                        {ACCOUNT_TYPES[row.type]}
                        {row.is_archived && ', archived'}
                      </p>
                      <div className="flex gap-3">
                        <button className="link" onClick={() => setEditing(row)}>
                          Edit
                        </button>
                        <button
                          className="link"
                          onClick={() =>
                            write.mutate({
                              method: 'PATCH',
                              path: `/accounts/${row.id}/`,
                              body: { is_archived: !row.is_archived },
                            })
                          }
                        >
                          {row.is_archived ? 'Restore' : 'Archive'}
                        </button>
                        <button className="link" onClick={() => remove.ask(row.id, row.name)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between border-b-2 border-ink py-3 font-medium">
                <p>Total across active accounts</p>
                <Money value={total} />
              </div>
            </>
          )
        }}
      </Query>

      {editing && (
        <AccountForm
          account={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {remove.dialog}
    </>
  )
}
