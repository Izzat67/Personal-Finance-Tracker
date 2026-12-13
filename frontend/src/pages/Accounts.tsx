import { useState } from 'react'
import { useAccounts, useWrite } from '../api/hooks'
import type { Account } from '../api/types'
import { AccountFields } from '../components/AccountFields'
import { useDelete } from '../components/useDelete'
import { Empty, Modal, Money, PageHeader, Query } from '../components/ui'
import { ACCOUNT_ICONS, ACCOUNT_TYPES } from '../lib/format'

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
                  <li key={row.id} className="flex gap-3 border-b border-rule py-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-lg bg-tint text-xl grayscale"
                    >
                      {ACCOUNT_ICONS[row.type]}
                    </span>
                    <div className="min-w-0 flex-1">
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
        <Modal
          title={editing === 'new' ? 'New account' : 'Edit account'}
          onClose={() => setEditing(null)}
        >
          <AccountFields
            account={editing === 'new' ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        </Modal>
      )}
      {remove.dialog}
    </>
  )
}
