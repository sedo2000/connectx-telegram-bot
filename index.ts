import type { VercelRequest, VercelResponse } from '@vercel/node';
import webhookHandler from './api/webhook';
import healthHandler from './api/health';

// Single Vercel Node entrypoint. Keep routing explicit so both endpoints
// are served by the same deployed function.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/api/health' || pathname === '/health') {
    return healthHandler(req, res);
  }
  if (pathname === '/api/webhook') {
    return webhookHandler(req, res);
  }
  return res.status(404).json({ ok: false, error: 'Not found' });
}
