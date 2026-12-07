# ConnectX Telegram Bot

ConnectX is a multilingual Telegram communication bot built with TypeScript, grammY, Supabase and Vercel.

## Current features
- First-use language selection with 20 language options.
- Personal deep links: `https://t.me/<bot>?start=u_<telegram_id>`.
- Sender chooses anonymous or identity-visible delivery for each conversation.
- Text and Telegram media relay through Telegram's `copyMessage` API where the Bot API supports copying that message type.
- Inbox metadata plus replay of the copied message content.
- Reply sessions with a separate anonymous/identity-visible choice.
- Block and unblock users, including a personal blocked-users list.
- Report users from inbox; private developer moderation commands.
- Telegram Stars support invoices in XTR.
- Supabase persistence for users, inbox messages, sessions, blocks and reports.
- Vercel health endpoint and webhook endpoint.

## Admin commands
Only the configured `ADMIN_ID` can use these commands in a private chat:
- `/admin` — overview and moderation summary.
- `/reports` — list recent open reports.
- `/resolve <report_id>` — resolve a report.
- `/ban <user_id>` and `/unban <user_id>` — platform-level user moderation.

## User commands
- `/start` — start or open the personal link.
- `/stop` — end the active sending session.
- `/unblock <user_id>` — remove a user from your block list.

## Required Vercel environment variables
Set these in **Project → Settings → Environment Variables** for Production:
- `BOT_TOKEN` — token from @BotFather.
- `ADMIN_ID` — your numeric Telegram user ID.
- `WEBHOOK_SECRET` — random Telegram-compatible secret (5–256 characters).
- `SUPABASE_URL` — Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service-role key. Keep it secret; never expose it in client code.

Never commit a real `.env` file or credentials.

## Database
The production Supabase project uses `supabase/schema.sql`. The schema is safe to apply more than once. All tables have Row Level Security enabled; the bot uses the service-role key only on the server.

## Deployment and webhook
- Production domain: `https://connectx-telegram-bot.vercel.app`
- Health: `GET /api/health`
- Deep diagnostics: `GET /api/health?deep=1` (checks Telegram Bot API credentials and Supabase connectivity without returning secrets).
- Telegram webhook: `POST /api/webhook`; requests must include Telegram's `X-Telegram-Bot-Api-Secret-Token` matching `WEBHOOK_SECRET`.

## Important limitations
Telegram's Bot API cannot copy every service or protected message type. Unsupported message types may fail to relay. Albums are currently relayed as individual message updates rather than a single grouped album. The bot is a serverless webhook application; persistent state belongs in Supabase, not local files.
