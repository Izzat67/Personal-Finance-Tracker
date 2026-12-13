import { useAuth0 } from '@auth0/auth0-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useProfile, useWrite } from '../api/hooks'

const LINKS = [
  ['/', 'Overview'],
  ['/transactions', 'Transactions'],
  ['/budgets', 'Budgets'],
  ['/accounts', 'Accounts'],
  ['/categories', 'Categories'],
]

const CURRENCIES = ['MYR', 'SGD', 'USD', 'EUR', 'GBP', 'AUD', 'JPY', 'IDR', 'THB', 'INR']

function Settings() {
  const { logout } = useAuth0()
  const profile = useProfile()
  const write = useWrite()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  function toggleTheme() {
    document.documentElement.classList.toggle('dark', !dark)
    localStorage.setItem('theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }

  return (
    <div className="flex items-center gap-4 md:flex-col md:items-start md:gap-3">
      <select
        aria-label="Currency"
        className="cursor-pointer bg-transparent font-mono text-sm"
        value={profile.data?.currency ?? 'MYR'}
        onChange={(event) =>
          write.mutate({ method: 'PATCH', path: '/me/', body: { currency: event.target.value } })
        }
      >
        {CURRENCIES.map((code) => (
          <option key={code}>{code}</option>
        ))}
      </select>
      {write.error && (
        <p role="alert" className="text-xs text-red">
          Currency not saved.
        </p>
      )}
      <button className="link" onClick={toggleTheme}>
        {dark ? 'Light' : 'Dark'}
      </button>
      <button
        className="link"
        onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
      >
        Sign out
      </button>
    </div>
  )
}

export function Layout() {
  return (
    <div className="mx-auto min-h-screen max-w-6xl md:grid md:grid-cols-[12rem_1fr]">
      <header className="flex items-center justify-between border-b border-rule px-4 py-3 md:sticky md:top-0 md:h-screen md:flex-col md:items-start md:justify-start md:border-r md:border-b-0 md:px-6 md:py-8">
        <p className="font-serif text-2xl">Ledger</p>
        <nav className="fixed inset-x-0 bottom-0 z-10 grid auto-cols-fr grid-flow-col border-t border-rule bg-paper md:static md:mt-8 md:flex md:flex-col md:gap-1 md:border-0">
          {LINKS.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `py-3 text-center text-xs md:py-1 md:text-left md:text-sm ${
                  isActive
                    ? 'font-medium shadow-[inset_0_2px_0_var(--ink)] md:underline md:underline-offset-8 md:shadow-none'
                    : 'text-faded hover:text-ink'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="md:mt-auto">
          <Settings />
        </div>
      </header>
      <main className="min-w-0 px-4 pt-6 pb-24 md:px-10 md:py-8">
        <Outlet />
      </main>
    </div>
  )
}
