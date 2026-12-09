// api/send-contact.js — Contact form delivery via Telegram with distributed Redis rate limiting & strict validation
const { enforceRateLimit } = require('./_ratelimit');
const { getRequestId, logEvent } = require('./_logger');
const {
  parseAndValidateBody,
  validateRequiredString,
  validateOptionalString,
  validateEmail
} = require('./_validate');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const allowed = await enforceRateLimit(req, res, {
    bucket: 'send-contact',
    limit: 10,
    windowSeconds: 600
  });
  if (!allowed) return;

  const body = parseAndValidateBody(req, res, {
    allowedKeys: ['name', 'email', 'subject', 'message', 'timestamp'],
    maxBytes: 8192
  });
  if (!body) return;

  const emailCheck = validateEmail(body.email);
  if (!emailCheck.ok) return res.status(400).json({ ok: false, error: emailCheck.error });

  const msgCheck = validateRequiredString(body.message, 'message', { minLen: 1, maxLen: 2000 });
  if (!msgCheck.ok) return res.status(400).json({ ok: false, error: msgCheck.error });

  const nameCheck = validateOptionalString(body.name, 'name', 120);
  if (!nameCheck.ok) return res.status(400).json({ ok: false, error: nameCheck.error });

  const subjectCheck = validateOptionalString(body.subject, 'subject', 120);
  if (!subjectCheck.ok) return res.status(400).json({ ok: false, error: subjectCheck.error });

  const tsCheck = validateOptionalString(body.timestamp, 'timestamp', 100);
  if (!tsCheck.ok) return res.status(400).json({ ok: false, error: tsCheck.error });

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const senderName = nameCheck.value || 'غير مذكور / Anonymous';
  const topic = subjectCheck.value || 'عام / General';
  const time = tsCheck.value || new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' });

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '📩 رسالة تواصل جديدة – Tahfidh Tracker',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `👤 الاسم: ${senderName}`,
    `📧 البريد: ${emailCheck.value}`,
    `📌 الموضوع: ${topic}`,
    '',
    '💬 الرسالة:',
    msgCheck.value,
    '',
    `🕒 التاريخ: ${time}`,
    '',
    '━━━━━━━━━━━━━━━━━━'
  ].join('\n').slice(0, 4000);

  try {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: USER_ID, text }),
        signal: AbortSignal.timeout(8000),
      }
    );
    const data = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !data.ok) throw new Error(data.description || `Telegram HTTP ${tgRes.status}`);
    return res.status(200).json({ ok: true });
  } catch (err) {
    logEvent('error', '/api/send-contact', 'Telegram delivery failed', {
      requestId: getRequestId(req),
      status: 502,
      error: err && err.message ? err.message : String(err)
    });
    return res.status(502).json({ ok: false, error: 'Failed to deliver message' });
  }
};
