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
cd apps/customer
npm install
cd ..\admin
npm install
```

Start local infrastructure:

```bash
docker compose up -d postgres redis
```

Run the customer LIFF app:

```bash
cd apps/customer
npm run dev
```

Run the admin dashboard:

```bash
cd apps/admin
npm run dev
```

Run the API:

```bash
cd apps/api
go run ./cmd/api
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
cd apps/customer
npm run build
cd ..\admin
npm run build
cd ..\api
go test ./...
```
