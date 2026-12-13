# Personal Finance Tracker

Track accounts, income, spending and monthly budgets. React in front, a Django REST API behind, Auth0 for sign-in, SQLite for storage. It runs on your own computer.

## What you need

| Tool | Version |
|---|---|
| Python | 3.12 or newer |
| [uv](https://docs.astral.sh/uv/) | any recent |
| Node.js | 22.22 or newer |
| An [Auth0](https://auth0.com) account | the free plan |

Signing in needs an internet connection, because Auth0 is a cloud service.

## 1. Set up Auth0

In the Auth0 dashboard:

**Create the API** (Applications → APIs → Create API)

- Identifier: `https://finance-tracker.local/api`. It is only a name and never has to resolve. This is your **audience**.
- Signing algorithm: `RS256`.
- In the API's settings, turn on **Allow Offline Access**. Without it you get signed out when the access token expires.

**Create the application** (Applications → Applications → Create → Single Page Application)

- Set all three of these to `http://localhost:5173`:
  - Allowed Callback URLs
  - Allowed Logout URLs
  - Allowed Web Origins
- Turn on **Refresh Token Rotation**.
- Note the **Domain** and **Client ID**.

If sign-in fails saying the client is not authorized to access the API, open the API's **Application Access** tab and allow this application for user access.

Auth0 shows a consent screen the first time you sign in from `localhost`. That is expected. Accept it.

## 2. Configure

From the project folder, in PowerShell:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

On macOS or Linux use `cp` with forward slashes.

| File | Setting | Value |
|---|---|---|
| `backend/.env` | `AUTH0_DOMAIN` | your tenant domain, without `https://` |
| `backend/.env` | `AUTH0_AUDIENCE` | the API identifier |
| `frontend/.env` | `VITE_AUTH0_DOMAIN` | the same domain |
| `frontend/.env` | `VITE_AUTH0_CLIENT_ID` | the application's Client ID |
| `frontend/.env` | `VITE_AUTH0_AUDIENCE` | the same identifier as the backend |

Neither `.env` file is committed.

## 3. Run

Use two terminals.

```powershell
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py runserver
```

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Add an account first, then transactions.

## Tests and checks

```powershell
cd backend
uv run pytest
uv run ruff check
```

```powershell
cd frontend
npm test
npm run typecheck
npm run lint
npm run build
```

The backend tests cover token checking, one user being unable to reach another's data, database constraints, and budget and report totals. They sign their own test tokens, so they need no Auth0 account.

## How it behaves

- **Amounts are always positive.** The income or expense type gives the direction.
- **Balances are calculated** from the opening balance and the transactions. They are never stored.
- **Transfers between your accounts** have no screen of their own yet. Record an expense on one account and an income on the other, both under the *Transfer* category. Reports leave that category out.
- **Deleting** an account or category that has transactions is refused. Archive it instead. Deleting a category also removes its budgets.
- **One currency** per user. Changing it relabels the amounts and does not convert them.
- **SQLite has no true decimal type.** Amounts are declared `DECIMAL(19,4)` and rounded to four places on the way out. That is exact for everyday sums, and it stops being exact past about 15 significant digits.
- **Phones:** the layout works on narrow screens, but you cannot open the app from a phone over Wi-Fi. Auth0 sign-in requires `https` on any address other than `localhost`.

## Layout

```
backend/    Django project (config/), app (finance/), tests/
frontend/   Vite + React app
```

To back up your data, copy `backend/db.sqlite3` while the server is stopped.
