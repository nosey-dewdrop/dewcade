// Minimal, owner-readable intake. Reports are unverified; this performs no automatic moderation.
// Only room, reason, server time and verification enter private Blob storage. No free text/media.
const { put } = require('@vercel/blob');
const { createHash, randomBytes } = require('node:crypto');
const REASONS = new Set(['harassment', 'unsafe-media', 'spam', 'other']);
const BODY_LIMIT = 256;
const RATE_MS = 60000;
const MAX_RATE_KEYS = 1000;
const rates = new Map();
// A per-instance salt makes ephemeral rate keys unlinkable across instances/restarts.
// Raw IP addresses are neither stored in this map nor logged or written to Blob.
const salt = randomBytes(16).toString('hex');
function allow(req, now) {
  for (const [key, at] of rates) if (now - at >= RATE_MS) rates.delete(key);
  const forwarded = req.headers?.['x-forwarded-for'];
  const address = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : 'unknown').slice(0, 128);
  const key = createHash('sha256').update(salt).update(address).digest('hex');
  if (rates.has(key) || rates.size >= MAX_RATE_KEYS) return false;
  rates.set(key, now);
  return true;
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'method' });
  }
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type'] || '')) return res.status(415).json({ error: 'json required' });
  const length = Number(req.headers?.['content-length']);
  if (Number.isFinite(length) && length > BODY_LIMIT) return res.status(413).json({ error: 'body too large' });
  const body = req.body;
  // The platform parses JSON before this handler. Validate bounded fields without serializing
  // arbitrary nested data; additional fields (including comments/identity) are rejected.
  if (!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'invalid report' });
  const keys = Object.keys(body);
  if (keys.length !== 2 || !keys.includes('room') || !keys.includes('reason') ||
      typeof body.room !== 'string' || !/^[A-Z]{4}$/.test(body.room) ||
      typeof body.reason !== 'string' || !REASONS.has(body.reason)) return res.status(400).json({ error: 'invalid report' });
  const now = Date.now();
  if (!allow(req, now)) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'slow down' });
  }
  const report = { room: body.room, reason: body.reason, timestamp: new Date(now).toISOString(), verification: 'unverified' };
  try {
    await put(`reports/v0/${now}.json`, JSON.stringify(report), { access: 'private', addRandomSuffix: true, contentType: 'application/json' });
    return res.status(201).json({ ok: true, verification: 'unverified' });
  } catch {
    return res.status(503).json({ error: 'report unavailable' });
  }
};
