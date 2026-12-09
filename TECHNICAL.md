# Technical documentation

This document contains the application setup and engineering notes for Cakelytix. For the customer experience, marketing strategy and portfolio materials, see [README.md](README.md) and the [marketing portfolio](marketing/).

## Architecture

Cakelytix is a React 19 and TypeScript single-page application built with Vite. Its Express 5 API is written in JavaScript and uses PostgreSQL. The interface includes responsive storefront and customer flows, staff/admin tools and delivery-partner workflows. The API also supports realtime delivery updates and optional integrations. Docker and GitHub Actions configuration are included in the repository.

## Requirements

- Node.js 22
- PostgreSQL 16 or later
- npm
- Optional Docker and Docker Compose for containerised use

## Local development

1. Copy `.env.example` to `.env` and `backend/.env.example` to `backend/.env`.
2. Create the PostgreSQL database configured by `DATABASE_URL` in `backend/.env`.
3. Install dependencies with `npm ci` and `npm --prefix backend ci`.
4. Apply database migrations with `npm --prefix backend run migrate`.
5. Start the API with `npm run api` and the UI with `npm run dev` in separate terminals.
6. Open `http://localhost:5173`.

To grant a local account administrator access, register normally and then update its role in PostgreSQL:

```sql
UPDATE users SET role = 'admin' WHERE email = 'admin@cakelytix.com';
```

When Docker runs with `DEMO_MODE=true`, local demonstration accounts are created for administrator, bakery staff and delivery-partner roles. The shared password is set by `DEMO_ACCOUNT_PASSWORD`. The default local-only account addresses are `admin@cakelytix.com`, `staff@cakelytix.com` and `delivery@cakelytix.com`. Demo account setup must not be enabled in production.

## Verification

Run `npm run check`. This runs frontend linting and build, backend syntax checks and the API test suite. GitHub Actions is configured to perform checks for pushes and pull requests. The repository's automated checks do not replace production, accessibility, browser or marketing measurement validation.

## Docker

Set `JWT_SECRET` to a random value of at least 32 characters, then run `docker compose up --build`. The application is served at `http://localhost:8080`; migrations run before the API starts. Follow the environment examples and deployment provider guidance for all other secrets and configuration.

## Business configuration and integrations

The sample business configuration uses LKR, daily opening hours from 8:00 am to 8:00 pm, Trincomalee District as the delivery area, `admin@cakelytix.com` as the public email address and `0763861875` as the public telephone number. Verify business ownership, contact details, service area, delivery availability, pricing, consumer terms and applicable local requirements before using them publicly.

Payment, email and SMS workflows are represented in the application, but real delivery requires accounts and credentials for the chosen external providers. Select providers that support the business location, currency and applicable requirements. The chatbot uses offline rule-based replies without an AI key; adding `OPENAI_API_KEY` in `backend/.env` enables the optional live language-model integration. Image generation, maps and Stripe checkout also depend on provider configuration. Do not commit credentials.

## Security and privacy

Keep secrets in ignored `.env` files or deployment secret managers. The application uses signed authentication tokens, password hashes, role checks, validation, restricted CORS, security response headers and encrypted personal information in relevant workflows. These controls do not by themselves establish legal compliance or production security. Review deployment configuration, access, retention, consent, incident response and provider terms before handling real customer data.

## Search and measurement notes

The document title, description, social sharing metadata and structured business information are maintained in `index.html`; crawler rules are in `public/robots.txt`. Search engines need a public, crawlable deployment and accurate canonical domain before indexing can be assessed. Avoid publishing a sitemap or canonical URL for an unverified domain.

The admin analytics endpoint summarises order and sales activity; it is not a web analytics or advertising attribution system. No analytics vendor, tracking pixel or campaign attribution code is enabled by this documentation change. Before collecting behavioural data, define the purpose, consent and retention approach, validate applicable requirements and test that opt-outs are respected.

## Repository map

- `src/` — React application, pages, components, styles and client-side types.
- `backend/src/` — Express API, authentication, business logic and integrations.
- `backend/migrations/` — database schema migrations.
- `public/` — static public assets, including crawler guidance.
- `marketing/` — strategy and portfolio documentation, not campaign execution evidence.
- `index.html` — application shell and search/social metadata.
