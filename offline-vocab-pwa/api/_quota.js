import crypto from 'crypto';

const DEFAULT_GLOBAL_LIMIT_SECONDS = 60000; // 1,000 mins (~$2.00/day at $0.12/hr)
const DEFAULT_GUEST_LIMIT_SECONDS = 3600; // 60 mins/day per guest device
const DEFAULT_USER_LIMIT_SECONDS = 10800; // 180 mins/day per signed-in user
const DEFAULT_IP_LIMIT_SECONDS = 18000; // 5 hrs/day per shared IP (campus Wi-Fi friendly)
const DEFAULT_GUEST_POOL_RATIO = 0.7; // Guests use first 70%; final 30% reserved for signed-in users
const TTL_SECONDS = 60 * 60 * 24; // 24h auto-expiry
const MAX_MINTS_PER_15M = 10; // Anti-bot token mint rate limit per guest/IP
const HEARTBEAT_COOLDOWN_SECONDS = 45; // Prevents heartbeat flood DoS against global pool

export function getQuotaConfig() {
  const globalLimitSeconds =
    Number(process.env.DAILY_GLOBAL_LIMIT_SECONDS) || DEFAULT_GLOBAL_LIMIT_SECONDS;
  const guestPoolRatio =
    Number(process.env.GUEST_POOL_RATIO) > 0 && Number(process.env.GUEST_POOL_RATIO) <= 1
      ? Number(process.env.GUEST_POOL_RATIO)
      : DEFAULT_GUEST_POOL_RATIO;

  return {
    globalLimitSeconds,
    guestPoolLimitSeconds: Math.floor(globalLimitSeconds * guestPoolRatio),
    guestLimitSeconds:
      Number(process.env.DAILY_GUEST_LIMIT_SECONDS) || DEFAULT_GUEST_LIMIT_SECONDS,
    userLimitSeconds:
      Number(process.env.DAILY_USER_LIMIT_SECONDS) || DEFAULT_USER_LIMIT_SECONDS,
    ipLimitSeconds:
      Number(process.env.DAILY_IP_LIMIT_SECONDS) || DEFAULT_IP_LIMIT_SECONDS
  };
}

/**
 * Blocks cross-origin abuse from third-party websites or headless curl scripts.
 */
export function verifySameOrigin(req) {
  const host = String(req.headers?.host || '').toLowerCase();
  const origin = String(req.headers?.origin || '').toLowerCase();
  const referer = String(req.headers?.referer || '').toLowerCase();

  // Allow local dev
  if (host.startsWith('localhost:') || host.startsWith('127.0.0.1:')) {
    return true;
  }

  const checkUrlMatchesHost = (urlStr) => {
    if (!urlStr) return false;
    try {
      const parsed = new URL(urlStr);
      return parsed.host.toLowerCase() === host;
    } catch {
      return false;
    }
  };

  if (origin) {
    return checkUrlMatchesHost(origin);
  }
  if (referer) {
    return checkUrlMatchesHost(referer);
  }

  // Reject requests with neither Origin nor Referer in production
  return false;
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

export async function verifySignedInUser(req) {
  const authHeader = String(req.headers?.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const accessToken = authHeader.slice(7).trim();
  if (!accessToken) return null;

  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).replace(/\/$/, '');
  const supabaseAnonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  if (!supabaseUrl || !supabaseAnonKey) return null;

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: supabaseAnonKey
      }
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (user?.id) {
      return { userId: String(user.id), email: user.email || '' };
    }
  } catch {
    // Fall back to guest identity on auth check error
  }
  return null;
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

/**
 * Rate-limits token minting (max 10 tokens per 15 mins per identity)
 * to prevent automated scripts from looping /api/soniox-token.
 */
export async function checkMintRateLimit(identity) {
  if (!isRedisConfigured()) return true;
  const actor = identity.userId ? `u:${identity.userId}` : `g:${identity.guestId}`;
  const key = `ratelimit:mint:${actor}`;
  const count = Number(await redisCommand(['INCR', key])) || 1;
  if (count === 1) {
    await redisCommand(['EXPIRE', key, 900]); // 15-minute window
  }
  return count <= MAX_MINTS_PER_15M;
}

/**
 * Acquires a 45-second cooldown lock per identity for /api/soniox-heartbeat
 * so a malicious client cannot flood heartbeats to exhaust the global daily pool.
 */
export async function acquireHeartbeatCooldown(identity) {
  if (!isRedisConfigured()) return true;
  const actor = identity.userId ? `u:${identity.userId}` : `g:${identity.guestId}`;
  const key = `cooldown:hb:${actor}`;
  const result = await redisCommand(['SET', key, '1', 'EX', HEARTBEAT_COOLDOWN_SECONDS, 'NX']);
  return result === 'OK';
}

function buildKeys({ guestId, ipHash, userId }) {
  const date = getUtcDateKey();
  return {
    globalKey: `quota:global:${date}`,
    userKey: userId ? `quota:user:${userId}:${date}` : null,
    guestKey: `quota:guest:cookie:${guestId}:${date}`,
    ipKey: `quota:guest:ip:${ipHash}:${date}`
  };
}

export async function checkQuotaStatus(identity) {
  const cfg = getQuotaConfig();
  const isSignedIn = Boolean(identity.userId);
  const dailyLimitSeconds = isSignedIn ? cfg.userLimitSeconds : cfg.guestLimitSeconds;

  if (!isRedisConfigured()) {
    return {
      enforced: false,
      allowed: true,
      tier: isSignedIn ? 'user' : 'guest',
      remainingSeconds: dailyLimitSeconds,
      globalRemainingSeconds: cfg.globalLimitSeconds,
      dailyLimitSeconds
    };
  }

  const { globalKey, userKey, guestKey, ipKey } = buildKeys(identity);

  if (isSignedIn && userKey) {
    const [globalRaw, userRaw] = await Promise.all([
      redisCommand(['GET', globalKey]),
      redisCommand(['GET', userKey])
    ]);

    const globalUsed = Number(globalRaw) || 0;
    const userUsed = Number(userRaw) || 0;
    const globalRemaining = Math.max(0, cfg.globalLimitSeconds - globalUsed);
    const userRemaining = Math.max(0, cfg.userLimitSeconds - userUsed);

    if (globalRemaining <= 0) {
      return {
        enforced: true,
        allowed: false,
        tier: 'user',
        code: 'GLOBAL_LIMIT_REACHED',
        message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
        remainingSeconds: 0,
        globalRemainingSeconds: 0,
        dailyLimitSeconds
      };
    }

    if (userRemaining <= 0) {
      return {
        enforced: true,
        allowed: false,
        tier: 'user',
        code: 'USER_LIMIT_REACHED',
        message: 'You reached your 3-hour daily cloud allowance — switched to local mode.',
        remainingSeconds: 0,
        globalRemainingSeconds: globalRemaining,
        dailyLimitSeconds
      };
    }

    return {
      enforced: true,
      allowed: true,
      tier: 'user',
      remainingSeconds: Math.min(userRemaining, globalRemaining),
      globalRemainingSeconds: globalRemaining,
      dailyLimitSeconds
    };
  }

  const [globalRaw, guestRaw, ipRaw] = await Promise.all([
    redisCommand(['GET', globalKey]),
    redisCommand(['GET', guestKey]),
    redisCommand(['GET', ipKey])
  ]);

  const globalUsed = Number(globalRaw) || 0;
  const guestUsed = Number(guestRaw) || 0;
  const ipUsed = Number(ipRaw) || 0;

  const globalRemaining = Math.max(0, cfg.globalLimitSeconds - globalUsed);
  const guestPoolRemaining = Math.max(0, cfg.guestPoolLimitSeconds - globalUsed);
  const guestRemaining = Math.max(0, cfg.guestLimitSeconds - guestUsed);
  const ipRemaining = Math.max(0, cfg.ipLimitSeconds - ipUsed);

  if (globalRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GLOBAL_LIMIT_REACHED',
      message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
      remainingSeconds: 0,
      globalRemainingSeconds: 0,
      dailyLimitSeconds
    };
  }

  if (guestPoolRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GUEST_POOL_RESERVED',
      message:
        'Guest cloud pool is busy right now — sign in (free) for priority access, or keep translating in local mode.',
      remainingSeconds: 0,
      globalRemainingSeconds: globalRemaining,
      dailyLimitSeconds
    };
  }

  if (guestRemaining <= 0 || ipRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GUEST_LIMIT_REACHED',
      message:
        'You reached your 60-min daily guest limit — sign in (free) to unlock 3 hrs/day, or continue in local mode.',
      remainingSeconds: 0,
      globalRemainingSeconds: globalRemaining,
      dailyLimitSeconds
    };
  }

  return {
    enforced: true,
    allowed: true,
    tier: 'guest',
    remainingSeconds: Math.min(guestRemaining, guestPoolRemaining, ipRemaining),
    globalRemainingSeconds: globalRemaining,
    dailyLimitSeconds
  };
}

export async function recordUsageChunk(identity, seconds = 60) {
  const cfg = getQuotaConfig();
  const isSignedIn = Boolean(identity.userId);
  const dailyLimitSeconds = isSignedIn ? cfg.userLimitSeconds : cfg.guestLimitSeconds;
  const safeSeconds = Math.max(10, Math.min(120, Math.round(Number(seconds) || 60)));

  if (!isRedisConfigured()) {
    return {
      enforced: false,
      allowed: true,
      tier: isSignedIn ? 'user' : 'guest',
      remainingSeconds: dailyLimitSeconds,
      dailyLimitSeconds
    };
  }

  const { globalKey, userKey, guestKey, ipKey } = buildKeys(identity);

  if (isSignedIn && userKey) {
    const [globalUsed, userUsed] = await Promise.all([
      redisCommand(['INCRBY', globalKey, safeSeconds]),
      redisCommand(['INCRBY', userKey, safeSeconds])
    ]);

    await Promise.all([
      redisCommand(['EXPIRE', globalKey, TTL_SECONDS]),
      redisCommand(['EXPIRE', userKey, TTL_SECONDS])
    ]);

    const globalRemaining = Math.max(0, cfg.globalLimitSeconds - (Number(globalUsed) || 0));
    const userRemaining = Math.max(0, cfg.userLimitSeconds - (Number(userUsed) || 0));

    if (globalRemaining <= 0) {
      return {
        enforced: true,
        allowed: false,
        tier: 'user',
        code: 'GLOBAL_LIMIT_REACHED',
        message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
        remainingSeconds: 0,
        dailyLimitSeconds
      };
    }

    if (userRemaining <= 0) {
      return {
        enforced: true,
        allowed: false,
        tier: 'user',
        code: 'USER_LIMIT_REACHED',
        message: 'You reached your 3-hour daily cloud allowance — switched to local mode.',
        remainingSeconds: 0,
        dailyLimitSeconds
      };
    }

    return {
      enforced: true,
      allowed: true,
      tier: 'user',
      remainingSeconds: Math.min(userRemaining, globalRemaining),
      dailyLimitSeconds
    };
  }

  const [globalUsed, guestUsed, ipUsed] = await Promise.all([
    redisCommand(['INCRBY', globalKey, safeSeconds]),
    redisCommand(['INCRBY', guestKey, safeSeconds]),
    redisCommand(['INCRBY', ipKey, safeSeconds])
  ]);

  await Promise.all([
    redisCommand(['EXPIRE', globalKey, TTL_SECONDS]),
    redisCommand(['EXPIRE', guestKey, TTL_SECONDS]),
    redisCommand(['EXPIRE', ipKey, TTL_SECONDS])
  ]);

  const globalRemaining = Math.max(0, cfg.globalLimitSeconds - (Number(globalUsed) || 0));
  const guestPoolRemaining = Math.max(0, cfg.guestPoolLimitSeconds - (Number(globalUsed) || 0));
  const guestRemaining = Math.max(0, cfg.guestLimitSeconds - (Number(guestUsed) || 0));
  const ipRemaining = Math.max(0, cfg.ipLimitSeconds - (Number(ipUsed) || 0));

  if (globalRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GLOBAL_LIMIT_REACHED',
      message: 'Daily free cloud pool is full — switched to local mode so you can keep translating.',
      remainingSeconds: 0,
      dailyLimitSeconds
    };
  }

  if (guestPoolRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GUEST_POOL_RESERVED',
      message:
        'Guest cloud pool is busy right now — sign in (free) for priority access, or keep translating in local mode.',
      remainingSeconds: 0,
      dailyLimitSeconds
    };
  }

  if (guestRemaining <= 0 || ipRemaining <= 0) {
    return {
      enforced: true,
      allowed: false,
      tier: 'guest',
      code: 'GUEST_LIMIT_REACHED',
      message:
        'You reached your 60-min daily guest limit — sign in (free) to unlock 3 hrs/day, or continue in local mode.',
      remainingSeconds: 0,
      dailyLimitSeconds
    };
  }

  return {
    enforced: true,
    allowed: true,
    tier: 'guest',
    remainingSeconds: Math.min(guestRemaining, guestPoolRemaining, ipRemaining),
    dailyLimitSeconds
  };
}
