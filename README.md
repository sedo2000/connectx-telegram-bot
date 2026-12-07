# ConnectX Telegram Bot

A multilingual Telegram communication bot starter built with TypeScript, grammY, Supabase and Vercel.

## Included in this first foundation
- Language selection with 20 available language choices.
- Personal deep-link entry points.
- Telegram message relay foundation for text and supported media.
- Telegram Stars donation invoices (XTR).
- Developer-only `/admin` entry point.
- Supabase-backed user and inbox metadata.
- Vercel webhook endpoint at `/api/webhook` and health endpoint at `/api/health`.

## Required Vercel Environment Variables
Set these in **Project → Settings → Environment Variables**:

- `BOT_TOKEN` — token from @BotFather.
- `ADMIN_ID` — your numeric Telegram user ID.
- `WEBHOOK_SECRET` — random Telegram-compatible secret (5–256 characters).
- `SUPABASE_URL` — Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service-role key. Keep it secret; never expose it in client code.

Optional: `BOT_USERNAME`, `PUBLIC_BOT_NAME`.

Never commit a real `.env` file or credentials.

## Database
Run `supabase/schema.sql` in the Supabase SQL Editor before using the bot.

## Deployment
1. Connect this GitHub repository to Vercel.
2. Add the environment variables above to Production, Preview and Development as needed.
3. Deploy.
4. Set Telegram's webhook to `https://YOUR-VERCEL-DOMAIN/api/webhook` using Telegram's `setWebhook` method and pass the same `WEBHOOK_SECRET` as `secret_token`.
5. Verify `https://YOUR-VERCEL-DOMAIN/api/health`.

## Important
Vercel serverless functions are stateless. Persistent user and message metadata belongs in Supabase. Telegram Stars invoices use currency `XTR`; no payment provider token is required for Stars.

This is the initial repository foundation, not the complete production feature set. Full reply threading, inbox browsing, block/report controls, complete translations, and the final privacy-mode UX remain planned work.
