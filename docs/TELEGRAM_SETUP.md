# Telegram Bot Integration Setup

NexaDesk AI uses the **Official Telegram Bot API** exclusively. Each organization connects its own Telegram bot via BotFather.

## Server Prerequisites

Set these server-only environment variables before connecting bots:

1. `ENCRYPTION_KEY` — 64-character hex string (32 bytes) used for AES-256-GCM encryption of bot tokens at rest:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. `TELEGRAM_WEBHOOK_BASE_URL` — Public HTTPS URL where Telegram can reach your deployment (e.g., `https://app.yourdomain.com`). Telegram requires valid HTTPS (no plain HTTP).

## Connecting a Bot (Per Organization)

1. Open **@BotFather** in Telegram and run `/newbot`.
2. Copy the HTTP API token (format: `123456789:AAH...`).
3. Navigate to **Dashboard → Telegram Integration**.
4. Select the target AI Chatbot, paste the bot token, and click **Validate & Connect Bot**.
5. The backend automatically:
   - Calls `getMe` to validate the token and fetch the bot username/display name.
   - Encrypts the token with AES-256-GCM before storing in `telegram_connections`.
   - Generates a random 256-bit webhook secret, stores its SHA-256 hash, and registers `/api/webhooks/telegram/[connectionId]` via `setWebhook`.

## Security & Reliability

- Every incoming webhook request MUST include a valid `X-Telegram-Bot-Api-Secret-Token` header matching the stored SHA-256 hash (constant-time verified).
- Duplicate Telegram retries are safely ignored via the unique constraint on `telegram_updates(connection_id, update_id)`.
- When **Human Takeover** is enabled on a Telegram conversation, automated AI replies are paused and human agent replies from the dashboard are delivered directly to the customer's Telegram chat.
