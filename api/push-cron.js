// api/push-cron.js — Scheduled endpoint that triggers class-time Web Push reminders
// Strictly suppresses notifications on configured Weekend Days & Holiday Ranges,
// uses atomic per-subscription Redis Hash updates, and fails closed if CRON_SECRET is missing in production.
const {
  loadSubscriptions,
  markSubscriptionSent,
  removeSubscriptionByFieldKey,
  shouldSendClassReminder,
  getVapidConfig,
  safeTokenEqual
} = require('./_push-store');

async function runPushCronSweep(options) {
  const opts = options || {};
  const windowMinutes = typeof opts.windowMinutes === 'number' ? opts.windowMinutes : 15;

  const vapid = getVapidConfig();
  if (!vapid.configured) {
    if (!opts.silentWhenUnconfigured) {
      console.warn('[push-cron] VAPID keys not configured on server.');
    }
    return { ok: false, status: 503, error: 'VAPID keys not configured on server' };
  }

  let webpush;
  try {
    webpush = require('web-push');
  } catch {
    return { ok: false, status: 500, error: 'web-push package is not installed' };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  let list;
  try {
    list = await loadSubscriptions();
  } catch (err) {
    console.error('[push-cron] Failed to load subscriptions (aborting sweep safely):', err && err.message ? err.message : err);
    return { ok: false, status: 503, error: 'Push subscription storage temporarily unavailable' };
  }

  const now = opts.nowDate ? new Date(opts.nowDate) : new Date();
  const stats = {
    checked: list.length,
    sent: 0,
    suppressedWeekend: 0,
    suppressedHoliday: 0,
    skippedAlreadySent: 0,
    skippedTime: 0,
    expiredRemoved: 0,
    errors: 0
  };

  for (const entry of list) {
    const decision = shouldSendClassReminder(entry, now, windowMinutes);
    if (!decision.send) {
      if (decision.reason === 'weekend') stats.suppressedWeekend++;
      else if (decision.reason === 'holiday') stats.suppressedHoliday++;
      else if (decision.reason === 'already_sent') stats.skippedAlreadySent++;
      else stats.skippedTime++;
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
      await markSubscriptionSent(entry, decision.zoned.dateStr);
      stats.sent++;
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) {
        // Subscription expired or revoked — remove only this field atomically
        try {
          await removeSubscriptionByFieldKey(entry._fieldKey);
          stats.expiredRemoved++;
        } catch (delErr) {
          console.error('[push-cron] Failed to delete expired subscription:', delErr.message);
          stats.errors++;
        }
      } else {
        console.error('[push-cron] send failed:', err && err.message ? err.message : err);
        stats.errors++;
      }
    }
  }

  if (stats.sent > 0 || stats.expiredRemoved > 0 || stats.errors > 0) {
    console.log('[push-cron] sweep complete:', JSON.stringify(stats));
  }

  return { ok: true, status: 200, stats };
}

const pushCronHandler = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const isProduction = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
  const cronSecret = (process.env.CRON_SECRET || '').trim();

  // Fail closed in production if CRON_SECRET is missing
  if (isProduction && !cronSecret) {
    console.error('[push-cron] Blocked: CRON_SECRET is not configured in production.');
    return res.status(503).json({ ok: false, error: 'CRON_SECRET is not configured in production' });
  }

  // Strictly require Authorization: Bearer <CRON_SECRET> (no query-string secret support)
  if (cronSecret) {
    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
    const bearerPrefix = 'Bearer ';
    const providedToken = authHeader.startsWith(bearerPrefix)
      ? authHeader.slice(bearerPrefix.length).trim()
      : '';
    if (!providedToken || !safeTokenEqual(providedToken, cronSecret)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
  }

  const result = await runPushCronSweep({ windowMinutes: 15 });
  if (!result.ok) {
    return res.status(result.status || 500).json({ ok: false, error: result.error });
  }
  return res.status(200).json({ ok: true, stats: result.stats });
};

pushCronHandler.runPushCronSweep = runPushCronSweep;
module.exports = pushCronHandler;
