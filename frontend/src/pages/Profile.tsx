import { useAuth0 } from '@auth0/auth0-react'
import { useState, type ReactNode } from 'react'
import { useAccounts, useProfile, useTransactions, useWrite } from '../api/hooks'
import { Avatar } from '../components/Avatar'
import { PageHeader } from '../components/ui'

const CURRENCIES = ['MYR', 'SGD', 'USD', 'EUR', 'GBP', 'AUD', 'JPY', 'IDR', 'THB', 'INR']

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 border-b border-rule py-2">
      <dt className="text-sm text-faded">{label}</dt>
      <dd className="min-w-0 text-right text-sm break-words">{children}</dd>
    </div>
  )
}

export function Profile() {
  const { user, logout } = useAuth0()
  const profile = useProfile()
  const accounts = useAccounts()
  const transactions = useTransactions('page_size=1')
  const write = useWrite()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  function chooseTheme(next: boolean) {
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }

  return (
    <>
      <PageHeader title="Profile">
        <button
          className="btn"
          onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
        >
          Sign out
        </button>
      </PageHeader>

      <div className="flex items-center gap-4 rounded-xl bg-tint p-4">
        <Avatar name={user?.name} picture={user?.picture} className="size-16 text-2xl" />
        <div className="min-w-0">
          <p className="truncate font-serif text-xl">{user?.name ?? 'Signed in'}</p>
          {user?.email && <p className="truncate text-sm text-faded">{user.email}</p>}
        </div>
      </div>

      <h2 className="mt-8 border-b border-rule pb-2 font-serif text-lg">Preferences</h2>
      <dl>
        <Row label="Currency">
          <select
            aria-label="Currency"
            className="input"
            value={profile.data?.currency ?? 'MYR'}
            disabled={!profile.data}
            onChange={(event) =>
              write.mutate({
                method: 'PATCH',
                path: '/me/',
                body: { currency: event.target.value },
              })
            }
          >
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </Row>
        <Row label="Theme">
          {(['Light', 'Dark'] as const).map((label) => (
            <button
              key={label}
              aria-pressed={dark === (label === 'Dark')}
              className="btn aria-pressed:bg-blue aria-pressed:text-on-fill"
              onClick={() => chooseTheme(label === 'Dark')}
            >
              {label}
            </button>
          ))}
        </Row>
      </dl>
      {write.error && (
        <p role="alert" className="mt-2 text-sm text-red">
          {write.error.message}
        </p>
      )}

      <h2 className="mt-8 border-b border-rule pb-2 font-serif text-lg">Your records</h2>
      <dl>
        <Row label="Accounts">{accounts.data?.length ?? '…'}</Row>
        <Row label="Transactions">{transactions.data?.count ?? '…'}</Row>
      </dl>
    </>
  )
}
