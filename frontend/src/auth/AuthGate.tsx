import { Auth0Provider, useAuth0 } from '@auth0/auth0-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ApiError, createApi } from '../api/client'
import { ApiContext } from '../api/context'

const env = import.meta.env
const API_BASE = env.VITE_API_BASE_URL || 'http://localhost:8000'

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="mb-3 font-serif text-2xl">{title}</h1>
      <div className="space-y-4 text-sm text-faded">{children}</div>
    </main>
  )
}

/** Every page sits behind this: no session means a trip to Auth0 first. */
function RequireLogin({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, error, loginWithRedirect, getAccessTokenSilently } =
    useAuth0()
  const { pathname, search } = useLocation()

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: (count, failure) =>
              count < 2 && !(failure instanceof ApiError && failure.status >= 400),
          },
        },
      }),
  )
  const [api] = useState(() =>
    createApi(API_BASE, async () => {
      try {
        const token = await getAccessTokenSilently()
        if (!token) throw new Error('Auth0 returned no access token. Sign in again.')
        return token
      } catch (failure) {
        const code = (failure as { error?: string }).error
        if (['login_required', 'missing_refresh_token', 'invalid_grant'].includes(code ?? '')) {
          await loginWithRedirect()
        }
        throw failure
      }
    }),
  )

  useEffect(() => {
    // After a failed login, wait for a click. Redirecting again would loop.
    if (!isLoading && !isAuthenticated && !error) {
      void loginWithRedirect({ appState: { returnTo: pathname + search } })
    }
  }, [isLoading, isAuthenticated, error, loginWithRedirect, pathname, search])

  if (error) {
    return (
      <Notice title="Sign-in failed">
        <p>{error.message}</p>
        <button className="btn" onClick={() => loginWithRedirect()}>
          Try again
        </button>
      </Notice>
    )
  }
  if (!isAuthenticated) return <Notice title="myMoney">Checking your sign-in…</Notice>

  return (
    <QueryClientProvider client={queryClient}>
      <ApiContext.Provider value={api}>{children}</ApiContext.Provider>
    </QueryClientProvider>
  )
}

export function AuthGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate()

  if (!env.VITE_AUTH0_DOMAIN || !env.VITE_AUTH0_CLIENT_ID || !env.VITE_AUTH0_AUDIENCE) {
    return (
      <Notice title="Auth0 is not set up yet">
        <p>
          Copy <code>frontend/.env.example</code> to <code>frontend/.env</code>, fill in the three
          Auth0 values, then restart <code>npm run dev</code>. The README walks through it.
        </p>
      </Notice>
    )
  }

  return (
    <Auth0Provider
      domain={env.VITE_AUTH0_DOMAIN}
      clientId={env.VITE_AUTH0_CLIENT_ID}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: env.VITE_AUTH0_AUDIENCE,
      }}
      cacheLocation="localstorage"
      useRefreshTokens
      onRedirectCallback={(appState) => navigate(appState?.returnTo ?? '/', { replace: true })}
    >
      <RequireLogin>{children}</RequireLogin>
    </Auth0Provider>
  )
}
