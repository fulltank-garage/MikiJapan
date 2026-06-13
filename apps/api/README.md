# MikiJapan API

Backend API for MikiJapan.

## Local Development

Start Postgres and Redis from the repository root:

```bash
docker compose up -d postgres redis
```

Then run the API:

```bash
cd apps/api
copy .env.example .env
go run ./cmd/api
```

Run tests:

```bash
cd apps/api
go test ./...
```
