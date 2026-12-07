import type { VercelRequest, VercelResponse } from '@vercel/node';
import webhookHandler from './api/webhook';
import healthHandler from './api/health';

// Vercel's Node runtime supplies native Node response objects here.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/api/health' || pathname === '/health') {
    return healthHandler(req, res);
  }
  if (pathname === '/api/webhook') {
    return webhookHandler(req, res);
  }
  if (pathname === '/api/activate') {
    const activate = (await import('./api/activate')).default;
    return activate(req, res);
  }
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
}

export const config = { api: { bodyParser: false } };
