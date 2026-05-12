# MikiJapan API

Go Gin API for the MikiJapan frontend apps:

- `MikiJapan-Register`: `POST /api/auth/register`
- `MikiJapan-Profile`: `GET /api/auth/profile`
- `MikiJapan-Admin`: `POST /api/auth/login`, `/api/customers`
- `MikiJapan-Promotion`: static promotion page that links users into LINE

## Stack

- Go + Gin
- PostgreSQL via GORM
- Redis cache via go-redis
- JWT admin auth
- Local storefront image storage served from `/uploads`

## Run Locally

```bash
cp .env.example .env
docker compose up -d postgres redis
go run ./cmd/api
```

The API runs on `http://localhost:8080`.

Use Node.js 24.x for all Vite frontend repos.

## Frontend Environment

Use this base URL for the Vite apps:

```bash
VITE_API_BASE_URL=http://localhost:8080/api
```

The current profile frontend should call the profile endpoint with LIFF identity data:

```text
GET /api/auth/profile?lineUserId=<LINE_USER_ID>
```

For production, prefer `lineIdToken` from `liff.getIDToken()` and set `LINE_CHANNEL_ID`:

```text
GET /api/auth/profile?lineIdToken=<LIFF_ID_TOKEN>
```

## Registration

`POST /api/auth/register` accepts `multipart/form-data`.

Required fields already used by the Register frontend:

```text
firstName
lastName
nickname
phone
citizenId
shopPageUrl
storefrontImage
```

Optional LIFF fields:

```text
lineUserId
lineIdToken
lineDisplayName
linePictureUrl
```

The API enforces one person per account with unique constraints on:

- `line_user_id` when provided or verified from `lineIdToken`
- `citizen_id`
- `phone`

## Admin API

Login:

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@mikijapan.local",
  "password": "admin1234"
}
```

Customer endpoints require `Authorization: Bearer <token>`:

```text
GET    /api/customers
POST   /api/customers
PUT    /api/customers/:id
DELETE /api/customers/:id
```

Customer JSON matches the Admin frontend type:

```json
{
  "name": "Sakura Tanaka",
  "email": "sakura.t@example.com",
  "phone": "+81 90 1122 4588",
  "country": "Japan",
  "segment": "VIP",
  "status": "active",
  "totalOrders": 28,
  "totalSpent": 245000,
  "lastContact": "2026-04-29",
  "note": "สนใจแพ็กเกจดูแลรายเดือน"
}
```

## Notes For LIFF

Client-supplied `lineUserId` is useful for local testing, but production should send `lineIdToken` so the API verifies the user with LINE before storing or reading member data. Set these environment variables when ready:

```bash
LINE_CHANNEL_ID=<your LIFF channel id>
REQUIRE_LINE_ID_TOKEN=true
LINE_CHANNEL_ACCESS_TOKEN=<your LINE Messaging API channel access token>
LINE_REGISTER_RICH_MENU_ID=<rich menu id for new registrations>
LINE_MEMBER_RICH_MENU_ID=<rich menu id for approved members>
LINE_VERIFY_RICH_MENU_ID=<rich menu id for pending verification>
LINE_REJECTED_RICH_MENU_ID=<rich menu id for rejected applications>
LINE_MENU_SYNC_RICH_MENU_ID=<rich menu id for menu sync shortcut>
LINE_VERIFY_LIFF_ID=<LIFF id for pending verification page>
```

After registration, the API links the verification rich menu and sends a pending-review LINE message. When an admin updates an application to `approved`, the API links the member rich menu and sends an approved LINE message. When an admin updates an application to `rejected`, the API links the rejected rich menu and sends a rejected LINE message. When an admin deletes an application, the API links the register rich menu back to that LINE user. In production, missing required LINE variables now stop the API at startup so bad deploys are easier to catch.

When a customer blocks the LINE Official Account and adds it again, LINE sends a `follow` webhook. Configure the LINE Messaging API webhook URL to:

```text
https://<public-api-domain>/api/line/webhook
```

The API verifies `X-Line-Signature` with `LINE_CHANNEL_SECRET`, then links the rich menu from the current database state: approved members get the member rich menu, pending applications get the verify rich menu, rejected applications get the rejected rich menu, and unknown users get the register rich menu.

## Production Checklist

`APP_ENV=production` validates critical runtime config before the API starts. The API fails fast when these values are missing or unsafe:

```bash
APP_ENV=production
BASE_URL=https://<public-api-domain>
DATABASE_URL=<railway-postgres-url>
JWT_SECRET=<32+ random characters>
UPLOAD_DIR=/app/uploads
MAX_UPLOAD_MB=2
LINE_CHANNEL_ID=2010003223
LINE_CHANNEL_ACCESS_TOKEN=<messaging-api-channel-access-token>
LINE_CHANNEL_SECRET=<line-channel-secret>
LINE_REGISTER_RICH_MENU_ID=<register-rich-menu-id>
LINE_VERIFY_RICH_MENU_ID=<verify-rich-menu-id>
LINE_MEMBER_RICH_MENU_ID=<member-rich-menu-id>
LINE_REJECTED_RICH_MENU_ID=<rejected-rich-menu-id>
LINE_MENU_SYNC_RICH_MENU_ID=<menu-sync-rich-menu-id>
LINE_VERIFY_LIFF_ID=<verify-liff-id>
REQUIRE_LINE_ID_TOKEN=true
```

The API logs warnings, but still starts, for values that are usable while less ideal:

- `CORS_ALLOWED_ORIGINS=*`: replace with exact Vercel app domains when stable.
- `UPLOAD_DIR=uploads`: this is fine for local development only. In Railway production, use `UPLOAD_DIR=/app/uploads` and mount a Volume to `/app/uploads`.
- `REDIS_REQUIRED=false`: cache/realtime can continue without Redis, but production consistency is weaker.
- `ADMIN_PASSWORD=admin1234`: change before handing the system to store staff.

## Upload Storage

Storefront photos and generated LINE member-card images are written under `UPLOAD_DIR` and served from `/uploads`. On Railway, mount a Volume to `/app/uploads` and keep `UPLOAD_DIR=/app/uploads` so redeploys do not lose files.

Keep storefront uploads at `MAX_UPLOAD_MB=2` while using Railway Volume storage. This keeps image storage and admin loading predictable before moving uploads to object storage.

Railway Volume setup for the API service:

```bash
railway volume add --service <api-service-id> --environment <environment-id> --mount-path /app/uploads --json
railway variables set UPLOAD_DIR=/app/uploads
railway variables set MAX_UPLOAD_MB=2
```

Railway mounts volumes as `root`; this Docker image currently runs with the default container user so it can write to `/app/uploads` after the volume is attached.

Recommended later migration path to Cloudflare R2:

1. Create an R2 bucket and public/custom domain.
2. Add object-storage env vars to the API.
3. Upload existing `UPLOAD_DIR` files to R2 while preserving paths.
4. Update saved image URLs in the database to the R2 public domain.
5. Stop serving `/uploads` after old local files are no longer needed.
