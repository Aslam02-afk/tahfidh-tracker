// api/_ratelimit.js — Distributed Upstash Redis rate limiter (INCR + EXPIRE) with local fallback
const crypto = require('crypto');
const { getKvConfig, execRedisCommand } = require('./_push-store');

const localBuckets = new Map();

function getClientIp(req) {
  const headers = (req && req.headers) || {};
  // Prefer platform-trusted headers on Vercel/reverse proxies before generic x-forwarded-for
  const vercelFwd = headers['x-vercel-forwarded-for'];
  if (typeof vercelFwd === 'string' && vercelFwd.trim()) {
    return vercelFwd.split(',')[0].trim();
  }
  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  const xff = headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return (req && (req.ip || (req.socket && req.socket.remoteAddress))) || 'unknown';
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(String(ip || 'unknown')).digest('hex').slice(0, 16);
}

function checkLocalFallback(key, limit, windowMs, windowSlot) {
  const now = Date.now();
  if (localBuckets.size > 2000) {
    for (const [k, entry] of localBuckets) {
      if (now >= entry.resetAt) localBuckets.delete(k);
    }
  }
  const resetAt = (windowSlot + 1) * windowMs;
  let entry = localBuckets.get(key);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt };
    localBuckets.set(key, entry);
  }
  entry.count += 1;
  const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return {
    allowed: entry.count <= limit,
    count: entry.count,
    limit,
    remaining: Math.max(0, limit - entry.count),
    retryAfter,
    source: 'memory'
  };
}

/**
 * Checks rate limit for a request using Upstash Redis fixed-window counter (INCR + EXPIRE).
 * Falls back cleanly to in-memory counter in local dev or during transient Redis outages.
 */
async function checkRateLimit(req, options) {
  const opts = options || {};
  const bucket = String(opts.bucket || 'default');
  const limit = Number(opts.limit) > 0 ? Number(opts.limit) : 15;
  const windowSeconds = Number(opts.windowSeconds) > 0 ? Number(opts.windowSeconds) : 600;
  const windowMs = windowSeconds * 1000;
  const now = Date.now();
  const windowSlot = Math.floor(now / windowMs);
  const ipHash = hashIp(getClientIp(req));
  const redisKey = `tahfidh_rl:${bucket}:${ipHash}:${windowSlot}`;

  if (getKvConfig()) {
    try {
      const count = Number(await execRedisCommand(['INCR', redisKey], 3000));
      if (count === 1) {
        // Set TTL slightly past window boundary so the key always expires automatically
        await execRedisCommand(['EXPIRE', redisKey, windowSeconds + 5], 3000);
      }
      const retryAfter = Math.max(1, Math.ceil(((windowSlot + 1) * windowMs - now) / 1000));
      return {
        allowed: count <= limit,
        count,
        limit,
        remaining: Math.max(0, limit - count),
        retryAfter,
        source: 'redis'
      };
    } catch (err) {
      console.warn('[ratelimit] Redis unavailable, falling back to local memory bucket:', err && err.message ? err.message : err);
    }
  }

  return checkLocalFallback(redisKey, limit, windowMs, windowSlot);
}

/**
 * Enforces rate limit and sends HTTP 429 with Retry-After header when exceeded.
 * Returns true if request may proceed, false if 429 was sent.
 */
async function enforceRateLimit(req, res, options) {
  const result = await checkRateLimit(req, options);
  res.setHeader('X-RateLimit-Limit', String(result.limit));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfter));
    res.status(429).json({
      ok: false,
      error: 'Too many requests, please try again later',
      retryAfter: result.retryAfter
    });
    return false;
  }
  return true;
}

module.exports = {
  getClientIp,
  checkRateLimit,
  enforceRateLimit
};
