import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (new URL(req.url || '/', 'http://localhost').searchParams.get('deep') === '1') {
    const token = process.env.BOT_TOKEN;
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    let telegramApi = false;
    let webhookActive = false;
    let pendingUpdateCount = 0;
    let database = false;
    let botUsername: string | undefined;
    if (token) {
      try {
        const response = await fetch('https://api.telegram.org/bot' + token + '/getMe', {
          signal: AbortSignal.timeout(8000)
        });
        const payload: any = await response.json();
        telegramApi = response.ok && payload.ok === true;
        if (telegramApi) {
          botUsername = payload.result?.username;
          const webhookResponse = await fetch('https://api.telegram.org/bot' + token + '/getWebhookInfo', {
            signal: AbortSignal.timeout(8000)
          });
          const webhookPayload: any = await webhookResponse.json();
          const expectedUrl = 'https://connectx-telegram-bot.vercel.app/api/webhook';
          webhookActive = webhookResponse.ok && webhookPayload.ok === true && webhookPayload.result?.url === expectedUrl;
          pendingUpdateCount = Number(webhookPayload.result?.pending_update_count || 0);
        }
      } catch (error) {
        console.error('health telegram check', error);
      }
    }
    if (supabaseUrl && supabaseKey) {
      try {
        const client = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
        const { error } = await client.from('users').select('telegram_id').limit(1);
        database = !error;
        if (error) console.error('health database check', error.message);
      } catch (error) {
        console.error('health database check', error);
      }
    }
    const configured = Boolean(token && process.env.ADMIN_ID && process.env.WEBHOOK_SECRET && supabaseUrl && supabaseKey);
    res.statusCode = telegramApi && webhookActive && database && configured ? 200 : 503;
    return res.end(JSON.stringify({
      ok: telegramApi && webhookActive && database && configured,
      service: 'ConnectX Telegram Bot',
      status: telegramApi && webhookActive && database && configured ? 'ready' : 'needs_configuration',
      checks: { configured, telegramApi, webhookActive, database },
      pendingUpdateCount,
      ...(botUsername ? { botUsername } : {})
    }));
  }
  res.statusCode = 200;
  return res.end(JSON.stringify({ ok: true, service: 'ConnectX Telegram Bot', status: 'healthy' }));
}
