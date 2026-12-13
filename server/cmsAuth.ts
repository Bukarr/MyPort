import crypto from 'node:crypto';

export const ADMIN_SESSION_COOKIE = 'bukarr_admin_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface StoredAdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

export interface SessionPayload {
  sub: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function hashAdminPassword(
  password: string,
  salt: string = crypto.randomBytes(16).toString('hex')
): StoredAdminCredential {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return {
    salt,
    hash: derived,
    createdAt: new Date().toISOString(),
  };
}

export function verifyStoredAdminPassword(
  password: string,
  stored: StoredAdminCredential
): boolean {
  if (!password || !stored?.salt || !stored?.hash) return false;
  try {
    const candidate = crypto.scryptSync(password, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function verifyEnvAdminPassword(
  candidatePassword: string,
  configuredPassword: string
): boolean {
  if (!candidatePassword || !configuredPassword) return false;
  const candidateDigest = crypto
    .createHash('sha256')
    .update(candidatePassword)
    .digest();
  const expectedDigest = crypto
    .createHash('sha256')
    .update(configuredPassword)
    .digest();
  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

export function createSessionToken(
  secret: string,
  nowMs: number = Date.now(),
  ttlMs: number = SESSION_TTL_MS
): string {
  const payload: SessionPayload = {
    sub: 'admin',
    iat: nowMs,
    exp: nowMs + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  nowMs: number = Date.now()
): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const encodedPayload = token.slice(0, dotIdx);
  const signature = token.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const raw = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<SessionPayload>;
    if (
      parsed.sub !== 'admin' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      parsed.exp <= nowMs
    ) {
      return null;
    }
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function parseCookies(
  cookieHeader: string | undefined
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function isTrustedMutationOrigin(params: {
  originHeader?: string;
  hostHeader?: string;
  forwardedHostHeader?: string;
  requestedWithHeader?: string;
}): boolean {
  if (params.requestedWithHeader !== 'bukarr-admin') {
    return false;
  }

  const rawHost = (
    params.forwardedHostHeader ||
    params.hostHeader ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!params.originHeader) {
    return Boolean(rawHost);
  }

  try {
    const originHost = new URL(params.originHeader).host.toLowerCase();
    return Boolean(rawHost) && originHost === rawHost;
  } catch {
    return false;
  }
}
