import { useAuth0 } from '@auth0/auth0-react'
import { NavLink, Outlet } from 'react-router'
import { Avatar } from './Avatar'

const LINKS = [
  ['/', 'Overview', '🏠'],
  ['/transactions', 'Transactions', '💸'],
  ['/budgets', 'Budgets', '🎯'],
  ['/accounts', 'Accounts', '🏦'],
  ['/categories', 'Categories', '🏷️'],
]

function ProfileLink() {
  const { user } = useAuth0()
  return (
    <NavLink
      to="/profile"
      className={({ isActive }) =>
        `flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-sm md:px-3 md:py-2.5 ${
          isActive ? 'bg-blue font-medium text-on-fill' : 'hover:bg-rule/50'
        }`
      }
    >
      <Avatar name={user?.name} picture={user?.picture} className="size-8 text-sm" />
      <span>Profile</span>
    </NavLink>
  )
}

export function Layout() {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[13rem_1fr]">
      <header className="flex items-center justify-between border-b border-rule bg-tint px-2 py-1.5 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:justify-start md:border-r md:border-b-0 md:p-0">
        <p className="px-2 font-serif text-2xl text-blue md:px-6 md:pt-6 md:text-center">myMoney</p>
        <nav className="fixed inset-x-0 bottom-0 z-10 grid auto-cols-fr grid-flow-col border-t border-rule bg-tint gap-1 p-1 md:static md:border-0 md:flex md:flex-col md:px-3 md:pt-6">
          {LINKS.map(([to, label, icon]) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-lg py-2 text-xs md:flex-row md:gap-3 md:px-3 md:py-2.5 md:text-sm ${
                  isActive ? 'bg-blue font-medium text-on-fill' : 'hover:bg-rule/50'
                }`
              }
            >
              <span aria-hidden="true" className="text-base grayscale">
                {icon}
              </span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="md:mt-auto md:border-t md:border-rule md:p-3">
          <ProfileLink />
        </div>
      </header>
      <main className="min-w-0 px-4 pt-6 pb-24 md:px-10 md:py-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
