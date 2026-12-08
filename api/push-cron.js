// api/push-cron.js — Scheduled endpoint that triggers class-time Web Push reminders
// Strictly suppresses notifications on configured Weekend Days & Holiday Ranges,
// and automatically cleans up expired (404/410) push subscriptions.
const {
  loadSubscriptions,
  saveSubscriptions,
  shouldSendClassReminder,
  getVapidConfig
} = require('./_push-store');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  // Optional CRON_SECRET guard for production cron jobs
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (cronSecret) {
    const authHeader = req.headers.authorization || '';
    const queryToken = req.query && req.query.secret ? String(req.query.secret) : '';
    if (authHeader !== `Bearer ${cronSecret}` && queryToken !== cronSecret) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
  }

  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return res.status(503).json({ ok: false, error: 'VAPID keys not configured on server' });
  }

  let webpush;
  try {
    webpush = require('web-push');
  } catch {
    return res.status(500).json({ ok: false, error: 'web-push package is not installed' });
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const list = await loadSubscriptions();
  const now  = new Date();
  const kept = [];
  const stats = { checked: list.length, sent: 0, suppressedWeekend: 0, suppressedHoliday: 0, skippedTime: 0, expiredRemoved: 0, errors: 0 };

  for (const entry of list) {
    const decision = shouldSendClassReminder(entry, now, 5);
    if (!decision.send) {
      if (decision.reason === 'weekend') stats.suppressedWeekend++;
      else if (decision.reason === 'holiday') stats.suppressedHoliday++;
      else stats.skippedTime++;
      kept.push(entry);
      continue;
    }

    const isAr = entry.lang !== 'en';
    const payload = JSON.stringify({
      title: isAr ? `موعد حلقة ${entry.className}` : `Class Reminder: ${entry.className}`,
      body:  isAr ? 'حان وقت الحلقة — اضغط لفتح قائمة الطلاب وتسجيل الحضور.' : 'Class time has started — tap to open your student list.',
      url:   `class.html?classId=${encodeURIComponent(entry.classId)}`,
      tag:   `class-reminder-${entry.classId}-${decision.zoned.dateStr}`
    });

    try {
      await webpush.sendNotification(entry.subscription, payload);
      entry.lastSentDate = decision.zoned.dateStr;
      kept.push(entry);
      stats.sent++;
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) {
        // Subscription expired or revoked — remove cleanly
        stats.expiredRemoved++;
      } else {
        console.error('[push-cron] send failed:', err.message);
        kept.push(entry);
        stats.errors++;
      }
    }
  }

  if (stats.sent > 0 || stats.expiredRemoved > 0) {
    await saveSubscriptions(kept);
  }

  return res.status(200).json({ ok: true, stats });
};
