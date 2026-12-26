import type { IncomingMessage } from 'http';

// This prototype has no server sessions. Do not expose its paid AI proxy to a LAN.
const attempts = new Map<string, { start: number; count: number }>();
export function checkLocalRequest(req: IncomingMessage, now = Date.now()): { status: number; error: string } | null {
  const address = req.socket.remoteAddress || '';
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) return { status: 403, error: 'API disponible únicamente desde el equipo local.' };
  try {
    const host = new URL(`http://${req.headers.host}`);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(host.hostname)) throw new Error();
    if (req.headers.origin && new URL(req.headers.origin).host !== host.host) throw new Error();
    if (req.headers['sec-fetch-site'] === 'cross-site') throw new Error();
  } catch { return { status: 403, error: 'Origen de solicitud no permitido.' }; }
  if (req.method !== 'POST') return null;
  if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) return { status: 415, error: 'Se requiere application/json.' };
  const bucket = attempts.get(address);
  if (!bucket || now - bucket.start >= 60000) attempts.set(address, { start: now, count: 1 });
  else if (++bucket.count > 20) return { status: 429, error: 'Demasiadas consultas. Espera un minuto antes de reintentar.' };
  return null;
}
