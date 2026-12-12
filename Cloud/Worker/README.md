# Frontier AutoSpace Cloudflare Free-Tier Gateway

Stateless Cloudflare Worker + D1 + KV + R2 gateway bridging:
- **Custom Game Launcher** (`/manifest.json` + R2 build buckets)
- **Xsolla Login (Google OAuth)** + **Epic Online Services** into **one canonical `account_id`** (`/auth/session`, `/account/link`)
- **Photon Custom Authentication** (`/photon/auth`)
- **`.UserProfile` Cloud Save Sync** (`/cloud/profile`)
- **Xsolla Pay Station Checkout & Payment Webhooks** (`/xsolla/checkout`, `/xsolla/webhook`)
- **Promo / Creator Code Redemption** (`/cloud/redeem`)

## Free-Tier Resource Setup

1. Create D1 database, KV namespace, and R2 bucket:
   ```bash
   cd Cloud/Worker
   npm install
   npx wrangler d1 create autospace-prod
   npx wrangler kv namespace create JWKS_CACHE
   npx wrangler r2 bucket create autospace-launcher-builds
   ```
2. Paste the returned `database_id` and `id` into `wrangler.toml`, then apply `schema.sql`:
   ```bash
   npm run db:migrate:remote
   ```
3. Configure secrets (never committed to Git):
   ```bash
   npx wrangler secret put XSOLLA_API_KEY
   npx wrangler secret put XSOLLA_WEBHOOK_SECRET
   npx wrangler secret put XSOLLA_LOGIN_SECRET
   npx wrangler secret put PHOTON_WEBHOOK_SECRET
   ```
4. Deploy:
   ```bash
   npm run deploy
   ```

## Linking Google (Xsolla) + Epic Without Duplicates
- Both `xsolla_google` and `epic_eas`/`epic_puid` map into `account_identities(provider, external_id) -> accounts(account_id)`.
- Calling `POST /account/link` while signed into either account links the second identity (and merges any prior purchases/balances/highest `.UserProfile` revision atomically) into the single canonical `account_id`.
- Configure **Photon Dashboard -> Custom Authentication** to `POST https://<your-worker>.workers.dev/photon/auth` with header `X-Photon-Secret`.
- Configure **Epic Dev Portal -> Product -> Identity Providers -> OpenID Connect** with Xsolla Login so `EOS_Connect_LinkAccount` also merges Google & Epic into a single `EOS_ProductUserId`.
