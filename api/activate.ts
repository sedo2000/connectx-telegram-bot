import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  }
  const token = process.env.BOT_TOKEN;
  const secret = process.env.WEBHOOK_SECRET;
  if (!token || !secret || secret.length < 5 || secret.length > 256) {
    res.statusCode = 503;
    return res.end(JSON.stringify({ ok: false, error: 'Telegram webhook configuration is incomplete' }));
  }
  const webhookUrl = 'https://connectx-telegram-bot.vercel.app/api/webhook';
  try {
    const response = await fetch('https://api.telegram.org/bot' + token + '/setWebhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: secret,
        allowed_updates: ['message', 'callback_query', 'pre_checkout_query'],
        max_connections: 40
      }),
      signal: AbortSignal.timeout(15000)
    });
    const payload: any = await response.json();
    if (!response.ok || payload.ok !== true) {
      console.error('setWebhook failed', payload.description || response.status);
      res.statusCode = 502;
      return res.end(JSON.stringify({ ok: false, error: 'Telegram rejected the webhook configuration' }));
    }
    res.statusCode = 200;
    return res.end(JSON.stringify({
      ok: true,
      description: payload.description || 'Webhook was set',
      webhookUrl,
      allowedUpdates: ['message', 'callback_query', 'pre_checkout_query']
    }));
  } catch (error) {
    console.error('setWebhook request failed', error);
    res.statusCode = 502;
    return res.end(JSON.stringify({ ok: false, error: 'Could not reach Telegram Bot API' }));
  }
}
