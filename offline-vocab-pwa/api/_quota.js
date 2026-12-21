import crypto from 'crypto';

const DEFAULT_GLOBAL_LIMIT_SECONDS = 60000; // 1,000 mins (~$2.00/day at $0.12/hr)
const DEFAULT_GUEST_LIMIT_SECONDS = 3600; // 60 mins/day per guest device
const DEFAULT_USER_LIMIT_SECONDS = 10800; // 180 mins/day per signed-in user
const DEFAULT_IP_LIMIT_SECONDS = 18000; // 5 hrs/day per shared IP (campus Wi-Fi friendly)
const DEFAULT_GUEST_POOL_RATIO = 0.7; // Guests use first 70%; final 30% reserved for signed-in users
const TTL_SECONDS = 60 * 60 * 24; // 24h auto-expiry
const MAX_MINTS_PER_15M = 10; // Anti-bot token mint rate limit per guest/IP
const HEARTBEAT_COOLDOWN_SECONDS = 20; // Prevents heartbeat flood DoS while allowing 30s precise ticks
const FINAL_FLUSH_COOLDOWN_SECONDS = 5; // Allows immediate final-second flush on Stop/pause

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
export async function acquireHeartbeatCooldown(identity, isFinal = false) {
  if (!isRedisConfigured()) return true;
  const actor = identity.userId ? `u:${identity.userId}` : `g:${identity.guestId}`;
  const key = isFinal ? `cooldown:hb_final:${actor}` : `cooldown:hb:${actor}`;
  const ttl = isFinal ? FINAL_FLUSH_COOLDOWN_SECONDS : HEARTBEAT_COOLDOWN_SECONDS;
  const result = await redisCommand(['SET', key, '1', 'EX', ttl, 'NX']);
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
  const safeSeconds = Math.max(1, Math.min(120, Math.round(Number(seconds) || 60)));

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

// ── KPI Analytics Helpers (365-day retention in Upstash Redis) ───────────────
const KPI_TTL_SECONDS = 60 * 60 * 24 * 365;
const ALLOWED_KPI_EVENTS = new Set([
  'card_saved',
  'card_reviewed',
  'room_hosted',
  'room_joined',
  'silence_pause',
  'local_session',
  'limit_hit'
]);

function getPastDateKeys(days = 7) {
  const keys = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export async function recordKpiSessionStart(identity) {
  if (!isRedisConfigured()) return;
  const date = getUtcDateKey();
  const sessionsKey = `kpi:sessions:${date}`;
  const dauKey = identity.userId ? `kpi:dau:users:${date}` : `kpi:dau:guests:${date}`;
  const actor = identity.userId || identity.guestId;

  try {
    await Promise.all([
      redisCommand(['INCR', sessionsKey]),
      redisCommand(['EXPIRE', sessionsKey, KPI_TTL_SECONDS]),
      redisCommand(['SADD', dauKey, actor]),
      redisCommand(['EXPIRE', dauKey, KPI_TTL_SECONDS])
    ]);
  } catch {
    // Non-blocking analytics
  }
}

export async function recordKpiCloudSeconds(identity, seconds = 60) {
  if (!isRedisConfigured()) return;
  const date = getUtcDateKey();
  const totalSecKey = `kpi:cloud_seconds:${date}`;
  const tasks = [
    redisCommand(['INCRBY', totalSecKey, seconds]),
    redisCommand(['EXPIRE', totalSecKey, KPI_TTL_SECONDS])
  ];

  if (identity.userId) {
    // DSGVO Art. 5 data minimization: store an anonymized short hash instead of raw email addresses
    const anonHash = crypto
      .createHash('sha256')
      .update(`kpi:${identity.userId}`)
      .digest('hex')
      .slice(0, 10);
    const label = `student-${anonHash}`;
    const userRankKey = `kpi:user_seconds:${date}`;
    tasks.push(
      redisCommand(['ZINCRBY', userRankKey, seconds, label]),
      redisCommand(['EXPIRE', userRankKey, KPI_TTL_SECONDS])
    );
  }

  try {
    await Promise.all(tasks);
  } catch {
    // Non-blocking analytics
  }
}

export async function recordKpiEvent(eventName, identity) {
  if (!isRedisConfigured() || !ALLOWED_KPI_EVENTS.has(eventName)) return false;
  const date = getUtcDateKey();
  const eventKey = `kpi:event:${eventName}:${date}`;
  const dauKey = identity.userId ? `kpi:dau:users:${date}` : `kpi:dau:guests:${date}`;
  const actor = identity.userId || identity.guestId;

  try {
    await Promise.all([
      redisCommand(['INCR', eventKey]),
      redisCommand(['EXPIRE', eventKey, KPI_TTL_SECONDS]),
      redisCommand(['SADD', dauKey, actor]),
      redisCommand(['EXPIRE', dauKey, KPI_TTL_SECONDS])
    ]);
    return true;
  } catch {
    return false;
  }
}

export function isAdminEmail(email) {
  if (!email) return false;
  const raw = String(process.env.ADMIN_EMAIL || '').trim();
  if (!raw) return false;
  const allowed = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export async function getAdminKpiSnapshot() {
  const cfg = getQuotaConfig();
  const dates = getPastDateKeys(7);
  const today = dates[dates.length - 1];
  const hourlyRateUsd = 0.12;

  if (!isRedisConfigured()) {
    return {
      redisConfigured: false,
      today: {
        date: today,
        cloudSeconds: 0,
        cloudMinutes: 0,
        estimatedCostUsd: 0,
        dailyCapSeconds: cfg.globalLimitSeconds,
        dailyCapUsd: Number(((cfg.globalLimitSeconds / 3600) * hourlyRateUsd).toFixed(2)),
        capUsedPct: 0,
        dauUsers: 0,
        dauGuests: 0,
        dauTotal: 0,
        sessionsStarted: 0,
        localSessions: 0,
        cardsSaved: 0,
        cardsReviewed: 0,
        roomsHosted: 0,
        roomsJoined: 0,
        silencePauses: 0,
        limitHits: 0
      },
      last7Days: dates.map((d) => ({
        date: d,
        cloudSeconds: 0,
        cloudMinutes: 0,
        costUsd: 0,
        dauTotal: 0,
        sessions: 0,
        cardsSaved: 0
      })),
      topUsersToday: []
    };
  }

  // Fetch today's detailed metrics + top signed-in users
  const [
    quotaGlobalRaw,
    kpiCloudSecTodayRaw,
    dauUsersTodayRaw,
    dauGuestsTodayRaw,
    sessionsTodayRaw,
    localSessionsRaw,
    cardsSavedRaw,
    cardsReviewedRaw,
    roomsHostedRaw,
    roomsJoinedRaw,
    silencePausesRaw,
    limitHitsRaw,
    topUsersRaw
  ] = await Promise.all([
    redisCommand(['GET', `quota:global:${today}`]),
    redisCommand(['GET', `kpi:cloud_seconds:${today}`]),
    redisCommand(['SCARD', `kpi:dau:users:${today}`]),
    redisCommand(['SCARD', `kpi:dau:guests:${today}`]),
    redisCommand(['GET', `kpi:sessions:${today}`]),
    redisCommand(['GET', `kpi:event:local_session:${today}`]),
    redisCommand(['GET', `kpi:event:card_saved:${today}`]),
    redisCommand(['GET', `kpi:event:card_reviewed:${today}`]),
    redisCommand(['GET', `kpi:event:room_hosted:${today}`]),
    redisCommand(['GET', `kpi:event:room_joined:${today}`]),
    redisCommand(['GET', `kpi:event:silence_pause:${today}`]),
    redisCommand(['GET', `kpi:event:limit_hit:${today}`]),
    redisCommand(['ZREVRANGE', `kpi:user_seconds:${today}`, '0', '9', 'WITHSCORES'])
  ]);

  const cloudSeconds = Math.max(Number(quotaGlobalRaw) || 0, Number(kpiCloudSecTodayRaw) || 0);
  const cloudMinutes = Math.round(cloudSeconds / 60);
  const estimatedCostUsd = Number(((cloudSeconds / 3600) * hourlyRateUsd).toFixed(3));
  const dailyCapUsd = Number(((cfg.globalLimitSeconds / 3600) * hourlyRateUsd).toFixed(2));
  const capUsedPct =
    cfg.globalLimitSeconds > 0
      ? Math.min(100, Math.round((cloudSeconds / cfg.globalLimitSeconds) * 100))
      : 0;

  const dauUsers = Number(dauUsersTodayRaw) || 0;
  const dauGuests = Number(dauGuestsTodayRaw) || 0;

  // Parse Redis ZREVRANGE WITHSCORES flat array [member, score, member, score, ...]
  const topUsersToday = [];
  if (Array.isArray(topUsersRaw)) {
    for (let i = 0; i < topUsersRaw.length; i += 2) {
      const email = String(topUsersRaw[i] || '');
      const secs = Number(topUsersRaw[i + 1]) || 0;
      if (email) {
        topUsersToday.push({
          email,
          seconds: Math.max(1, Math.round(secs)),
          minutes: Math.max(1, Math.round(secs / 60)),
          estCostUsd: Number(((secs / 3600) * hourlyRateUsd).toFixed(3))
        });
      }
    }
  }

  // Fetch 7-day trend
  const last7Days = await Promise.all(
    dates.map(async (d) => {
      const [secRaw, quotaRaw, uRaw, gRaw, sessRaw, cardRaw] = await Promise.all([
        redisCommand(['GET', `kpi:cloud_seconds:${d}`]),
        redisCommand(['GET', `quota:global:${d}`]),
        redisCommand(['SCARD', `kpi:dau:users:${d}`]),
        redisCommand(['SCARD', `kpi:dau:guests:${d}`]),
        redisCommand(['GET', `kpi:sessions:${d}`]),
        redisCommand(['GET', `kpi:event:card_saved:${d}`])
      ]);
      const secs = Math.max(Number(secRaw) || 0, Number(quotaRaw) || 0);
      return {
        date: d,
        cloudSeconds: secs,
        cloudMinutes: Math.round(secs / 60),
        costUsd: Number(((secs / 3600) * hourlyRateUsd).toFixed(3)),
        dauTotal: (Number(uRaw) || 0) + (Number(gRaw) || 0),
        sessions: Number(sessRaw) || 0,
        cardsSaved: Number(cardRaw) || 0
      };
    })
  );

  return {
    redisConfigured: true,
    today: {
      date: today,
      cloudSeconds,
      cloudMinutes,
      estimatedCostUsd,
      dailyCapSeconds: cfg.globalLimitSeconds,
      dailyCapUsd,
      capUsedPct,
      dauUsers,
      dauGuests,
      dauTotal: dauUsers + dauGuests,
      sessionsStarted: Number(sessionsTodayRaw) || 0,
      localSessions: Number(localSessionsRaw) || 0,
      cardsSaved: Number(cardsSavedRaw) || 0,
      cardsReviewed: Number(cardsReviewedRaw) || 0,
      roomsHosted: Number(roomsHostedRaw) || 0,
      roomsJoined: Number(roomsJoinedRaw) || 0,
      silencePauses: Number(silencePausesRaw) || 0,
      limitHits: Number(limitHitsRaw) || 0
    },
    last7Days,
    topUsersToday
  };
}

