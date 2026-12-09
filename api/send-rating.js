// api/send-rating.js — App rating delivery via Telegram with distributed Redis rate limiting
const { enforceRateLimit } = require('./_ratelimit');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const allowed = await enforceRateLimit(req, res, {
    bucket: 'send-rating',
    limit: 10,
    windowSeconds: 600
  });
  if (!allowed) return;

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
