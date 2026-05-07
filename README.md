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
LINE_VERIFY_LIFF_ID=<LIFF id for pending verification page>
```

After registration, the API links the verification rich menu and sends a pending-review LINE message. When an admin updates an application to `approved`, the API links the member rich menu and sends an approved LINE message. When an admin updates an application to `rejected`, the API links the rejected rich menu and sends a rejected LINE message. When an admin deletes an application, the API links the register rich menu back to that LINE user. If the required LINE variables are missing, the database update still works but LINE rich menu/message delivery is skipped.
