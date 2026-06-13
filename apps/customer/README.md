# MikiJapan Customer LIFF

Unified LINE LIFF customer app for MikiJapan.

## Features

- `/point-wallet` or `/wallet` - point wallet and QR scan flow
- `/verify` - registration review status
- `/menu-sync` - LINE rich menu sync
- `/profile` - member profile
- `/error` - customer error screen
- `/promotion` or `/promo` - promotion page
- `/register` - member registration

`/` currently opens the point wallet flow.

## Local Development

From the repository root:

```bash
npm install
npm run dev:customer
```

Or from this directory:

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and set the LIFF/API values required for the route you are testing.
