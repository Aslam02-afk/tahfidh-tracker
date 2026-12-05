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

function cleanStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (isRateLimited(req)) {
    return res.status(429).json({ ok: false, error: 'Too many requests, please try again later' });
  }

  const { name, email, subject, message, timestamp } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ ok: false, error: 'Message is required' });
  }
  if (typeof email !== 'string') {
    return res.status(400).json({ ok: false, error: 'Valid email is required' });
  }
  if ((name !== undefined && name !== null && typeof name !== 'string') ||
      (subject !== undefined && subject !== null && typeof subject !== 'string') ||
      (timestamp !== undefined && timestamp !== null && typeof timestamp !== 'string')) {
    return res.status(400).json({ ok: false, error: 'Invalid input type' });
  }

  const trimmedEmail = cleanStr(email, 254);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return res.status(400).json({ ok: false, error: 'Valid email is required' });
  }

  const cleanMessage = cleanStr(message, 2000);
  if (!cleanMessage) {
    return res.status(400).json({ ok: false, error: 'Message is required' });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID   = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const senderName = cleanStr(name, 120) || 'غير مذكور / Anonymous';
  const topic      = cleanStr(subject, 120) || 'عام / General';
  const time       = cleanStr(timestamp, 100) || new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' });

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '📩 رسالة تواصل جديدة – Tahfidh Tracker',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `👤 الاسم: ${senderName}`,
    `📧 البريد: ${trimmedEmail}`,
    `📌 الموضوع: ${topic}`,
    '',
    '💬 الرسالة:',
    cleanMessage,
    '',
    `🕒 التاريخ: ${time}`,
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
    console.error('[send-contact]', err.message);
    return res.status(502).json({ ok: false, error: 'Failed to deliver message' });
  }
};

