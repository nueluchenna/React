import crypto from 'crypto';

const DEFAULT_GLOBAL_LIMIT_SECONDS = 60000; // 1,000 mins (~$2.00/day at $0.12/hr)
const DEFAULT_GUEST_LIMIT_SECONDS = 3600; // 60 mins/day per guest device
const DEFAULT_IP_LIMIT_SECONDS = 18000; // 5 hrs/day per shared IP (campus Wi-Fi friendly)
const TTL_SECONDS = 60 * 60 * 24; // 24h auto-expiry

export function getQuotaConfig() {
  return {
    globalLimitSeconds:
      Number(process.env.DAILY_GLOBAL_LIMIT_SECONDS) || DEFAULT_GLOBAL_LIMIT_SECONDS,
    guestLimitSeconds:
      Number(process.env.DAILY_GUEST_LIMIT_SECONDS) || DEFAULT_GUEST_LIMIT_SECONDS,
    ipLimitSeconds:
      Number(process.env.DAILY_IP_LIMIT_SECONDS) || DEFAULT_IP_LIMIT_SECONDS
  };
}

function getRedisCredentials() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

export function isRedisConfigured() {
  return Boolean(getRedisCredentials());
}

async function redisCommand(args) {
  const creds = getRedisCredentials();
  if (!creds) return null;

  const res = await fetch(`${creds.url}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });

  if (!res.ok) {
    throw new Error(`Redis REST error: HTTP ${res.status}`);
  }
  const data = await res.json();
  return data?.result ?? null;
}

function getUtcDateKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function getOrCreateGuestIdentity(req, res) {
  const cookies = parseCookies(req.headers?.cookie || '');
  let guestId = cookies['klar_gid'];

  if (!guestId || !/^[a-f0-9-]{16,64}$/i.test(guestId)) {
    guestId = crypto.randomUUID();
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    const cookieParts = [
      `klar_gid=${guestId}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${60 * 60 * 24 * 30}`
    ];
    if (isProd) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));
  }

  const forwarded = String(req.headers?.['x-forwarded-for'] || '');
  const rawIp = forwarded.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const ipSalt = process.env.QUOTA_IP_SALT || 'klar-default-salt';
  const ipHash = crypto
    .createHash('sha256')
    .update(`${ipSalt}:${rawIp}`)
    .digest('hex')
    .slice(0, 20);

  return { guestId, ipHash };
}

function buildKeys(guestId, ipHash) {
  const date = getUtcDateKey();
  return {
    globalKey: `quota:global:${date}`,
    guestKey: `quota:guest:cookie:${guestId}:${date}`,
    ipKey: `quota:guest:ip:${ipHash}:${date}`
  };
}

export async function checkQuotaStatus(guestId, ipHash) {
  const cfg = getQuotaConfig();

  if (!isRedisConfigured()) {
    return {
      enforced: false,
      allowed: true,
      remainingSeconds: cfg.guestLimitSeconds,
      globalRemainingSeconds: cfg.globalLimitSeconds,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  const { globalKey, guestKey, ipKey } = buildKeys(guestId, ipHash);

  const [globalRaw, guestRaw, ipRaw] = await Promise.all([
    redisCommand(['GET', globalKey]),
    redisCommand(['GET', guestKey]),
    redisCommand(['GET', ipKey])
  ]);

  const globalUsed = Number(globalRaw) || 0;
  const guestUsed = Number(guestRaw) || 0;
  const ipUsed = Number(ipRaw) || 0;

  const globalRemaining = Math.max(0, cfg.globalLimitSeconds - globalUsed);
  const guestRemaining = Math.max(0, cfg.guestLimitSeconds - guestUsed);
  const ipRemaining = Math.max(0, cfg.ipLimitSeconds - ipUsed);

  if (globalRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      code: 'GLOBAL_LIMIT_REACHED',
      message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
      remainingSeconds: 0,
      globalRemainingSeconds: 0,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  if (guestRemaining <= 0 || ipRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      code: 'GUEST_LIMIT_REACHED',
      message: 'You reached your 60-minute daily free cloud limit — switched to local mode.',
      remainingSeconds: 0,
      globalRemainingSeconds: globalRemaining,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  return {
    enforced: true,
    allowed: true,
    remainingSeconds: Math.min(guestRemaining, globalRemaining, ipRemaining),
    globalRemainingSeconds: globalRemaining,
    dailyLimitSeconds: cfg.guestLimitSeconds
  };
}

export async function recordUsageChunk(guestId, ipHash, seconds = 60) {
  const cfg = getQuotaConfig();
  const safeSeconds = Math.max(10, Math.min(120, Math.round(Number(seconds) || 60)));

  if (!isRedisConfigured()) {
    return {
      enforced: false,
      allowed: true,
      remainingSeconds: cfg.guestLimitSeconds,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  const { globalKey, guestKey, ipKey } = buildKeys(guestId, ipHash);

  const [globalUsed, guestUsed, ipUsed] = await Promise.all([
    redisCommand(['INCRBY', globalKey, safeSeconds]),
    redisCommand(['INCRBY', guestKey, safeSeconds]),
    redisCommand(['INCRBY', ipKey, safeSeconds])
  ]);

  // Ensure 24-hour TTL on all daily counters
  await Promise.all([
    redisCommand(['EXPIRE', globalKey, TTL_SECONDS]),
    redisCommand(['EXPIRE', guestKey, TTL_SECONDS]),
    redisCommand(['EXPIRE', ipKey, TTL_SECONDS])
  ]);

  const globalRemaining = Math.max(0, cfg.globalLimitSeconds - (Number(globalUsed) || 0));
  const guestRemaining = Math.max(0, cfg.guestLimitSeconds - (Number(guestUsed) || 0));
  const ipRemaining = Math.max(0, cfg.ipLimitSeconds - (Number(ipUsed) || 0));

  if (globalRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      code: 'GLOBAL_LIMIT_REACHED',
      message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
      remainingSeconds: 0,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  if (guestRemaining <= 0 || ipRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      code: 'GUEST_LIMIT_REACHED',
      message: 'You reached your 60-minute daily free cloud limit — switched to local mode.',
      remainingSeconds: 0,
      dailyLimitSeconds: cfg.guestLimitSeconds
    };
  }

  return {
    enforced: true,
    allowed: true,
    remainingSeconds: Math.min(guestRemaining, globalRemaining, ipRemaining),
    dailyLimitSeconds: cfg.guestLimitSeconds
  };
}
