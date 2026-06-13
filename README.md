# MikiJapan Monorepo

This monorepo combines the MikiJapan customer LIFF apps, admin dashboard, and backend API.

## Structure

```text
apps/
  customer/   Unified LINE LIFF customer app
  admin/      Admin dashboard
  api/        Backend API
packages/
  shared-types/
  shared-utils/
docs/
infra/
```

## Local Setup

Install frontend dependencies:

```bash
npm install
```

Start local infrastructure:

```bash
docker compose up -d postgres redis
```

Run the customer LIFF app:

```bash
npm run dev:customer
```

Run the admin dashboard:

```bash
npm run dev:admin
```

Run the API:

```bash
npm run dev:api
```

## Environment Files

Copy each example file before local development:

```bash
copy apps\customer\.env.example apps\customer\.env
copy apps\admin\.env.example apps\admin\.env
copy apps\api\.env.example apps\api\.env
```

## Build and Test

```bash
npm run build:customer
npm run build:admin
npm run test:api
```
