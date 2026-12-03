# Cakelytix

Cakelytix is an integrated custom-cake ordering system with a React 3D design studio, customer accounts, order and delivery tracking, staff workflows, administration, CRM notes, and loyalty points.

## Local development

Requirements: Node.js 22 and PostgreSQL 16+.

1. Copy `.env.example` to `.env` and `backend/.env.example` to `backend/.env`.
2. Create the PostgreSQL database configured by `DATABASE_URL`.
3. Install dependencies with `npm ci` and `npm --prefix backend ci`.
4. Run `npm --prefix backend run migrate`.
5. Start the API with `npm run api` and the UI with `npm run dev` in separate terminals.
6. Open `http://localhost:5173`.

To create a staff or admin account, register normally and then update its role in PostgreSQL:

```sql
UPDATE users SET role = 'admin' WHERE email = 'admin@cakelytix.com';
```

When Docker runs with `DEMO_MODE=true`, the system creates local demonstration accounts for the
existing administrator, bakery staff, and delivery-partner roles. Their shared password comes from
`DEMO_ACCOUNT_PASSWORD`; change it in your local `.env` file. The default local-only accounts are:

- `admin@cakelytix.com`
- `staff@cakelytix.com`
- `delivery@cakelytix.com`

Demo account setup is disabled outside demo mode and must never be enabled in production.

## Verification

Run `npm run check`. This lints and builds the frontend, checks backend syntax, and runs the API tests. GitHub Actions performs the same checks for every push and pull request.

## Docker

Set `JWT_SECRET` to a random value of at least 32 characters, then run `docker compose up --build`. The application is served at `http://localhost:8080` and migrations run before the API starts.

## Cakelytix business configuration

The storefront uses LKR, operates daily from 8:00 AM to 8:00 PM, and displays delivery availability for Trincomalee District. Public contact details are `admin@cakelytix.com` and `0763861875`. These defaults live in the frontend business configuration and can be overridden in the backend environment file.

Payment, email, and SMS workflows are prepared in the database and API, but real delivery of those services requires accounts with external providers. Choose a Sri Lankan-compatible payment gateway, transactional email provider, and SMS provider, then place their credentials in `backend/.env`—never commit credentials to GitHub. A public production website also requires a domain and hosting environment.

The AI chatbot (bottom-right on every page) works out of the box using offline rule-based replies. Add `OPENAI_API_KEY` in `backend/.env` to switch it to live language-model responses; if the key is missing or a call fails, it automatically falls back to the offline responder.

## Security

Secrets belong only in ignored `.env` files or the deployment platform's secret manager. Authentication uses short-lived signed tokens, password hashes, role checks, validation, restricted CORS, security headers, and rate limiting. Rotate any credential that was previously committed to Git history.
