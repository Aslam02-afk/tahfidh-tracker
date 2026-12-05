const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQS  = 15;
const rateBuckets    = new Map();

function isRateLimited(req) {
  const now = Date.now();
  const fwd = req.headers?.['x-forwarded-for'];
  const ip = (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown';
  if (rateBuckets.size > 1000) {
    for (const [k, entry] of rateBuckets) {
      if (now >= entry.resetAt) rateBuckets.delete(k);
    }
  }
  let entry = rateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, entry);
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQS;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (isRateLimited(req)) {
    return res.status(429).json({ ok: false, error: 'Too many requests, please try again later' });
  }

  const { rating, comment, timestamp } = req.body || {};
  const num = Number(rating);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return res.status(400).json({ ok: false, error: 'rating must be an integer 1–5' });
  }

  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    return res.status(400).json({ ok: false, error: 'comment must be a string' });
  }
  if (timestamp !== undefined && timestamp !== null && typeof timestamp !== 'string') {
    return res.status(400).json({ ok: false, error: 'timestamp must be a string' });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID   = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const stars    = '⭐'.repeat(num);
  const feedback = (typeof comment === 'string' && comment.trim()) ? comment.trim().slice(0, 1500) : 'No comment';
  const time     = (typeof timestamp === 'string' && timestamp.trim()) ? timestamp.trim().slice(0, 100) : new Date().toISOString();

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '⭐ Tahfidh Tracker – New Rating',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `📊 Rating: ${num} / 5  ${stars}`,
    `💬 Feedback:\n${feedback}`,
    '',
    `🕒 Time: ${time}`,
    '',
    '━━━━━━━━━━━━━━━━━━'
  ].join('\n').slice(0, 4000);

  try {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ chat_id: USER_ID, text }),
        signal:  AbortSignal.timeout(8000),
      }
    );
    const data = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !data.ok) throw new Error(data.description || `Telegram HTTP ${tgRes.status}`);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[send-rating]', err.message);
    return res.status(502).json({ ok: false, error: 'Failed to deliver rating' });
  }
};
