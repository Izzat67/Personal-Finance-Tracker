# Personal Finance Tracker: Implementation Plan (localhost)

## Context

The repo is empty apart from a `uv init` scaffold at the root (`pyproject.toml`, `src/personal_finance_tracker/__init__.py`, `uv.lock`, `.python-version` = 3.12). The goal is a full-stack personal finance tracker: a React SPA, a Django REST API and Auth0 login.

**Scope change:** the app runs on **localhost only**. The Azure hosting pieces (Azure SQL, App Service, Static Web Apps, the DB wake-up handling, deploy workflows) are out of the MVP. They are listed in optional Phase 5 so hosting stays possible later. The build order stays the same: backend, frontend pages, dashboard charts, then the README.

This plan lives in the repo at `docs/PLAN.md`. Keep that copy in sync with this file whenever the plan changes.

---

## Tech stack diagram

```mermaid
flowchart LR
    user(["You<br/>(desktop browser)"])

    subgraph Local["Your computer"]
        spa["Vite dev server · localhost:5173<br/>React 19 + TypeScript<br/>Tailwind v4 · React Router · TanStack Query<br/>react-hook-form + zod · Recharts<br/>@auth0/auth0-react"]
        api["Django runserver · localhost:8000<br/>Django 5.2 LTS + DRF<br/>Auth0JWTAuthentication (PyJWT)<br/>django-filter · django-cors-headers"]
        db[("SQLite<br/>backend/db.sqlite3")]
    end

    subgraph Auth0["Auth0 (Free, cloud)"]
        login["Universal Login<br/>SPA application"]
        jwks["JWKS endpoint<br/>/.well-known/jwks.json"]
    end

    user --> spa
    spa -->|"redirect login,<br/>get access token"| login
    spa -->|"REST JSON + Bearer JWT<br/>(CORS: localhost:5173 only)"| api
    api -->|"fetch + cache signing keys"| jwks
    api -->|"ORM queries + aggregations"| db
```

Request path: the browser loads the SPA from the Vite dev server. The SPA sends you to Auth0 Universal Login and gets back an access token (RS256 JWT, audience = the API). Every API call carries `Authorization: Bearer <token>`. Django checks the token's signature against Auth0's JWKS, plus its audience and issuer, and maps `sub` to a local Profile. Every query is scoped to that user. Logging in needs an internet connection, because Auth0 is a cloud service.

### Auth at a glance (Auth0)
| Piece | What it does |
|---|---|
| **Auth0 (Free plan)** | Hosts the login page, user accounts, passwords, social logins and MFA. The app never stores passwords. |
| **Auth0 "Single Page Application"** | The frontend's client ID. `@auth0/auth0-react` redirects to Universal Login and gets back an access token. Allowed URLs: `http://localhost:5173`. |
| **Auth0 "API"** (identifier = `AUTH0_AUDIENCE`) | Makes Auth0 issue an RS256 JWT access token meant for our Django API. |
| **Django `Auth0JWTAuthentication`** | Checks every request's `Authorization: Bearer` token: its signature against Auth0's public keys (JWKS), the `aud` (our API) and the `iss` (our tenant), and that it hasn't expired. No call to Auth0 per request; the keys are cached. |
| **Local `Profile` row** | First valid request with a new `sub` (Auth0's user id) creates a Django User + Profile. All finance data has a foreign key to that user. |

```mermaid
sequenceDiagram
    participant U as You
    participant SPA as React SPA
    participant A0 as Auth0
    participant API as Django API
    U->>SPA: open localhost:5173
    SPA->>A0: redirect to Universal Login
    U->>A0: sign in
    A0-->>SPA: access token (JWT, aud = API)
    SPA->>API: GET /api/accounts/ + Bearer token
    API->>A0: fetch JWKS (first time only, then cached)
    API->>API: verify signature, aud, iss, exp → map sub to Profile
    API-->>SPA: that user's data only
```

```mermaid
flowchart TB
    subgraph frontend["/frontend"]
        pages["pages/<br/>Dashboard · Accounts · Categories<br/>Transactions · Budgets"]
        comps["components/<br/>Layout · Money · States · Charts"]
        apiClient["api/client.ts<br/>token + ApiError"]
        types["api/types.ts<br/>hand-written API types"]
        pages --> comps
        pages --> apiClient
        apiClient --> types
    end

    subgraph backend["/backend"]
        views["finance/views.py<br/>OwnedQuerysetMixin viewsets"]
        ser["finance/serializers.py<br/>ownership + type validation"]
        rep["finance/reports.py<br/>ORM aggregations"]
        auth["finance/auth.py<br/>Auth0JWTAuthentication"]
        models["finance/models.py<br/>Profile · Account · Category<br/>Transaction · Budget"]
        views --> ser --> models
        views --> rep --> models
        auth --> models
    end

    apiClient -->|HTTP| views
```

---

## 1. Stack review for localhost

### Cut from the MVP (hosting only)
| Removed | Why it's not needed locally |
|---|---|
| Azure SQL, `mssql-django`, ODBC Driver 18 | SQLite is enough for one machine. Django keeps the DB switchable through settings if you host later. |
| DB "waking up" retry, 503 `db_waking`, frontend waking banner | SQLite never pauses. |
| Static Web Apps, App Service, `gunicorn`, `startup.sh` | `npm run dev` and `manage.py runserver` serve the app. gunicorn doesn't run on Windows anyway. |
| GitHub Actions deploy workflows, `staticwebapp.config.json`, CSP and HSTS headers, rate limiting, cost guard | Nothing is exposed to the internet. |
| `drf-spectacular` + `openapi-typescript` | Generated types are nice but not needed. Hand-written `api/types.ts` covers ~6 resources. Can come back in Phase 6. |

### Kept
| Piece | Why |
|---|---|
| Django 5.2 LTS + DRF, React + Vite + TS, Tailwind v4, React Router, TanStack Query, react-hook-form + zod, Recharts | These are the app itself, as requested. |
| **Auth0** | Requested, free and works on `localhost`. Replacing it would mean building our own login. It also keeps per-user data isolation real and tested. |
| **uv** | Already in use. Lockfile plus `uv run`. |
| **django-filter** | One filterset shared by the transaction list and CSV export, so both always filter the same way. |
| **PyJWT[crypto]** with `PyJWKClient` | RS256 checks plus cached JWKS fetches. No heavier Auth0 SDK. |
| **django-cors-headers** | The SPA (port 5173) and API (port 8000) are different origins, so CORS is still needed. Allow `http://localhost:5173` only. |
| **pytest + pytest-django, Ruff, ESLint + Prettier, Vitest** | Requested tests plus cheap lint. A tiny `ci.yml` (tests only, no deploy) is optional. |

### Design decisions (defaults; correct me if any are wrong)
1. **One currency per user** (`Profile.currency`, ISO code, default `MYR`). Multi-currency is out of scope.
2. **Account balance is computed, not stored**: `opening_balance + Σincome − Σexpense`, as one annotated query. Credit card balances go negative when money is owed.
3. **Account transfers are out of the MVP.** Workaround: an expense on the bank account plus an income on the card, both under a "Transfer" category that reports exclude. Proper transfers are in Phase 6.
4. **Categories referenced by transactions can't be deleted** (FK `PROTECT`). They can be archived (`is_archived`). Default categories are read-only.
5. **"This month" comes from the client** (`?month=2026-12`). The server never guesses your timezone. Transaction `date` is a `DateField`.
6. **Money crosses the API as strings** (DRF's default `COERCE_DECIMAL_TO_STRING`). The frontend formats with `Intl.NumberFormat` and converts to number only for charts.
7. **Django admin, sessions and templates are not installed.** API only.
8. **CSV export** goes through `fetch` with the bearer token and is saved as a blob. A plain `<a href>` can't carry the token.
9. **Auth0 tokens**: `cacheLocation="localstorage"` + `useRefreshTokens`, so you stay logged in across reloads.
10. **Desktop browser only.** Opening the app from a phone over your Wi-Fi won't work: the Auth0 SDK needs `https` on any origin other than `localhost`. The UI is still mobile-first, and you can test it with the browser's device toolbar.

---

## 2. Data model (Phase 1 builds this first)

```
Profile      user(1:1 auth.User), auth0_sub UNIQUE, currency CHAR(3), created_at
Account      id, user FK, name, type ENUM(cash,bank,ewallet,credit_card,savings),
             opening_balance DECIMAL(19,4), is_archived, created_at
             UNIQUE(user, name)
Category     id, user FK NULL (NULL = default), name, type ENUM(income,expense), is_archived
             UNIQUE(name,type) WHERE user IS NULL
             UNIQUE(user,name,type) WHERE user IS NOT NULL
Transaction  id, user FK, account FK PROTECT, category FK PROTECT,
             type ENUM(income,expense), amount DECIMAL(19,4) CHECK(amount > 0),
             date DATE, note VARCHAR(255), created_at, updated_at
             INDEX(user, date DESC), INDEX(user, category, date)
Budget       id, user FK, category FK, month DATE CHECK(day = 1),
             amount DECIMAL(19,4) CHECK(amount > 0)
             UNIQUE(user, category, month)
```
- Enums are `TextChoices` plus a `CheckConstraint` on the allowed values.
- The two conditional unique constraints on Category are needed because a plain `UNIQUE(user, name, type)` doesn't stop duplicate default categories, whose `user` is NULL.
- SQLite has no real DECIMAL type. Django's `DecimalField` still returns exact `Decimal` values, and a test checks that amounts round-trip exactly (`"10.1000"`).
- Rules a DB constraint can't express: an account or category must belong to the user (or be a default category), and the category type must match the transaction type. These live in serializer `validate()`, with querysets scoped to `request.user`. This is the main data-isolation risk (FK injection), so the tests cover it.

## 3. API surface

```
GET  /api/health/                 no auth
GET  /api/me/   PATCH /api/me/    profile (currency)
CRUD /api/accounts/               list annotated with current_balance
CRUD /api/categories/             defaults + own; defaults read-only
CRUD /api/transactions/           ?date_from&date_to&account&category&type&search&page
GET  /api/transactions/export/    same filterset, StreamingHttpResponse CSV
CRUD /api/budgets/                ?month=YYYY-MM; list annotated with spent, remaining, pct
GET  /api/reports/summary/?month=        income, expense, net
GET  /api/reports/by-category/?month=    expense per category
GET  /api/reports/trend/?months=6&end=   TruncMonth group-by, zero-filled months
```
Every viewset inherits one `OwnedQuerysetMixin` (`get_queryset` filters `user=request.user`, `perform_create` sets the user). That puts isolation in a single place. Aggregations use `Sum` + `Coalesce`, `filter=Q(...)`, `TruncMonth` and `Subquery`, with no Python loops. The one exception is zero-filling empty months in the trend, which is a 6-item list.

---

## 4. Target repo layout

```
/backend
  pyproject.toml, uv.lock, .python-version, .env.example, manage.py
  config/ (settings.py, urls.py, wsgi.py)
  finance/ (models, serializers, views, filters, reports.py, auth.py, migrations/)
  tests/ (conftest.py, test_auth.py, test_isolation.py, test_budgets.py, test_reports.py, ...)
/frontend
  package.json, vite.config.ts, .env.example
  src/ (main.tsx, App.tsx, api/, auth/, components/, pages/, lib/)
/docs/PLAN.md
README.md, .gitignore
```
The root `pyproject.toml`, `uv.lock`, `.python-version` and `src/` move into `/backend` (and `src/` is deleted). The root `.venv` is replaced by `backend/.venv`.

---

## 5. Phases

Each phase ends in a check that runs. A phase doesn't start until the previous one passes. Commits land per numbered step.

### Phase 0: Repo restructure and tooling
- [x] Copy this plan to `docs/PLAN.md` (done; re-copy after each plan revision).
- [x] Move the uv scaffold into `/backend`, delete `src/personal_finance_tracker` and the root `.venv`. Add a root `.gitignore` (`.env`, `.venv`, `node_modules`, `db.sqlite3`, `dist`).
- [x] `uv add django~=5.2 djangorestframework django-filter django-cors-headers "pyjwt[crypto]"` and `uv add --dev pytest pytest-django ruff`.
- **Check:** `uv run python -c "import django, rest_framework, jwt"` succeeds.

### Phase 1: Backend (models, API, auth)

_Status: built, 63 tests pass. The live check with a real Auth0 token is still open._

1. **Scaffold and settings.** `config/` project and `finance` app. Settings read env vars from `backend/.env`: `DJANGO_SECRET_KEY`, `DEBUG`, `CORS_ALLOWED_ORIGINS` (default `http://localhost:5173`), `AUTH0_DOMAIN`, `AUTH0_AUDIENCE`. SQLite at `backend/db.sqlite3`. Plus `.env.example` and the health endpoint.
   *Check:* `/api/health/` returns 200.
2. **Auth.** `finance/auth.py` has `Auth0JWTAuthentication`. It reads the bearer token, gets the signing key from a module-level `PyJWKClient` (cached), and runs `jwt.decode(algorithms=["RS256"], audience, issuer=f"https://{domain}/")`. It then does `get_or_create` on the Profile and User by `sub`. Default permission is `IsAuthenticated`.
   *Tests* sign tokens with a test RSA key and monkeypatch the JWK client. Cases: valid token, then expired, wrong audience, wrong issuer, HS256 / alg=none, missing header (all 401). The first request with a new `sub` creates exactly one Profile.
3. **Models and migrations.** The schema in §2. A data migration seeds default categories idempotently (`update_or_create`). Expense defaults: Food, Transport, Housing, Utilities, Shopping, Health, Entertainment, Education, Other. Income defaults: Salary, Business, Gift, Investment, Other. Transfer is excluded from reports.
   *Tests:* each constraint raises `IntegrityError` (negative amount, duplicate budget, budget month with day ≠ 1, duplicate default category).
4. **CRUD API.** `OwnedQuerysetMixin`, serializers with ownership and type-match validation, filterset with search on `note` and category name, `PageNumberPagination` (page size 20, max 100).
   *Tests in `test_isolation.py`:* a parametrized matrix where user B tries list, retrieve, update and delete on every one of user A's resources and gets 404. User B creates a transaction pointing at A's account or category and gets 400. User B edits a default category and gets 403.
5. **Reports, budgets, CSV.** `finance/reports.py` holds pure queryset functions. Budget list is annotated with `spent`. CSV export reuses the filterset.
   *Tests in `test_budgets.py` / `test_reports.py`:* fixed fixtures with known totals. Budget spent counts only that user, that category, that month and expense type. Over budget gives pct > 100. Trend zero-fills. Decimal values come back exact. A query-count assertion (`django_assert_num_queries`) proves the aggregations are single queries.
- **Phase check:** `uv run pytest` is green and `uv run ruff check` is clean. Live check: curl each endpoint against `runserver` with a real Auth0 test token (Auth0 dashboard → API → Test tab).

### Phase 2: Frontend pages

_Status: built and checked in a browser with a stand-in for Auth0. A real Auth0 login is still open._
1. **Scaffold.** Vite React-TS, Tailwind v4 (`@tailwindcss/vite`), React Router, TanStack Query, react-hook-form, zod, @auth0/auth0-react, ESLint/Prettier, Vitest. `.env.example`: `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, `VITE_AUTH0_AUDIENCE`, `VITE_API_BASE_URL` (default `http://localhost:8000`).
2. **Auth and API client.** `Auth0Provider` and a `<ProtectedRoute>` that calls `loginWithRedirect` when you aren't logged in. `api/client.ts` wraps fetch: `getAccessTokenSilently()` → `Authorization` header, then parses errors into a typed `ApiError`. Hand-written response types in `api/types.ts`.
3. **Shell.** Mobile-first layout: bottom nav on narrow screens, sidebar from `md` up. Dark mode toggle (a Tailwind `class` variant, saved in localStorage, defaulting to `prefers-color-scheme`). Shared `<Loading>`, `<Empty>`, `<ErrorState retry>`, `<Money>` and `<ConfirmDialog>`.
4. **Pages.** Accounts (list with balances, create/edit form), Categories (defaults read-only, custom CRUD, archive), Transactions (filter bar synced to URL search params, debounced search, pagination, create/edit modal, delete confirm, CSV export button), Budgets (month picker, progress bars that turn amber at ≥80% and red past 100% with an "Over by X" warning). zod schemas mirror the backend rules (amount > 0, 4-decimal max, required account and category, category type tied to the selected transaction type).
- **Phase check:** `tsc --noEmit`, `eslint`, `vitest` and `vite build` are green. Live check in the browser at 375 px (device toolbar) and 1280 px, light and dark. Log in → create account → add income and expense → balance updates → filter and search → export a CSV that opens with the right rows → set a budget → exceed it → red warning. Stop the backend → error states show with a retry button → restart → retry works.

### Phase 3: Dashboard charts

_Status: built. Totals checked in a browser against hand-added figures. Spending uses horizontal bars. The 6-month trend chart was later removed at the owner's request; its API endpoint remains._
- Dashboard page: three stat tiles (income, expenses, net savings with sign colour), a spending-by-category donut or bar (Recharts, top 6 plus "Other"), and a 6-month income vs expense grouped bar chart. Each widget has its own loading, empty and error states. Colours come from CSS variables so dark mode works.
- **Phase check:** numbers on the dashboard match `/api/reports/*` and a hand-computed fixture month. A new user with no data sees the empty states, not broken charts.

### Phase 4: README and polish

_Status: built. Install, tests and build verified from a fresh clone. CI has not run yet, since nothing is pushed._
- README sections:
  - prerequisites (Python 3.12 + uv, Node 20+)
  - Auth0 setup: create a SPA application (callback, logout and web origin = `http://localhost:5173`) and an API (identifier = audience, RS256, refresh-token rotation on), then copy the values into both `.env` files
  - running the backend (`uv sync`, `uv run python manage.py migrate`, `uv run python manage.py runserver`) and the frontend (`npm install`, `npm run dev`)
  - running the tests
- Optional: `.github/workflows/ci.yml` that runs the backend and frontend tests on push (no deploy).
- **Phase check:** follow the README from a fresh clone into a new folder and reach a working dashboard with no steps missing.

### Phase 5 (optional): host on Azure free tiers
Only if you decide to host later. Each item was in the earlier plan and was cut from the MVP:
- Azure SQL free-offer serverless DB via `mssql-django` (ODBC Driver 18), `DB_ENGINE=sqlite|mssql` switch, and a check that the constraints migrate on SQL Server.
- DB wake-up handling: connection retries, 503 `db_waking` middleware, and a "Waking up the database…" banner in the frontend.
- App Service F1 (gunicorn + startup script) and Static Web Apps Free (`staticwebapp.config.json` with SPA fallback and CSP).
- GitHub Actions deploy workflows, DRF throttling, production security settings, and a cost-guard checklist.

### Phase 6 (optional): features after MVP
Account transfers as a first-class type, recurring transactions, CSV import, generated API types (drf-spectacular → openapi-typescript).

---

## 6. Verification summary
- Backend: `cd backend && uv run pytest && uv run ruff check`, covering auth, the isolation matrix, budget and report math, and constraints.
- Frontend: `cd frontend && npm run typecheck && npm run lint && npm test && npm run build`.
- End-to-end: the live scenarios in each phase check, run on localhost with a real Auth0 login.
