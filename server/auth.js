import crypto from 'crypto';

const DEFAULT_PIN = 'nkps2026';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret() {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

export function getAdminPin() {
  return process.env.ADMIN_PIN || DEFAULT_PIN;
}

export function isUsingDefaultPin() {
  return !process.env.ADMIN_PIN;
}

export function verifyPin(input) {
  if (typeof input !== 'string') return false;
  const expected = getAdminPin();
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + SESSION_TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.role === 'admin' && typeof data.exp === 'number' && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function extractAdminStatus(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return false;
  return verifyAdminToken(auth.slice(7).trim());
}

export function generateEditToken() {
  return crypto.randomBytes(20).toString('base64url');
}

export function hashToken(token) {
  if (!token || typeof token !== 'string') return '';
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyEditToken(providedToken, storedHash) {
  if (!providedToken || !storedHash) return false;
  const a = Buffer.from(hashToken(providedToken));
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
