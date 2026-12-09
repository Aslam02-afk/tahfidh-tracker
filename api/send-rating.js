// api/send-rating.js — App rating delivery via Telegram with distributed Redis rate limiting & strict validation
const { enforceRateLimit } = require('./_ratelimit');
const { getRequestId, logEvent } = require('./_logger');
const {
  parseAndValidateBody,
  validateInteger,
  validateOptionalString
} = require('./_validate');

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

  const body = parseAndValidateBody(req, res, {
    allowedKeys: ['rating', 'comment', 'timestamp'],
    maxBytes: 4096
  });
  if (!body) return;

  const ratingCheck = validateInteger(body.rating, 'rating', { min: 1, max: 5 });
  if (!ratingCheck.ok) return res.status(400).json({ ok: false, error: ratingCheck.error });

  const commentCheck = validateOptionalString(body.comment, 'comment', 1500);
  if (!commentCheck.ok) return res.status(400).json({ ok: false, error: commentCheck.error });

  const tsCheck = validateOptionalString(body.timestamp, 'timestamp', 100);
  if (!tsCheck.ok) return res.status(400).json({ ok: false, error: tsCheck.error });

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID   = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const stars    = '⭐'.repeat(ratingCheck.value);
  const feedback = commentCheck.value || 'No comment';
  const time     = tsCheck.value || new Date().toISOString();

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '⭐ Tahfidh Tracker – New Rating',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `📊 Rating: ${ratingCheck.value} / 5  ${stars}`,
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
    logEvent('error', '/api/send-rating', 'Telegram delivery failed', {
      requestId: getRequestId(req),
      status: 502,
      error: err && err.message ? err.message : String(err)
    });
    return res.status(502).json({ ok: false, error: 'Failed to deliver rating' });
  }
};
