// api/push-cron.js — Scheduled endpoint that triggers class-time Web Push reminders
// Strictly suppresses notifications on configured Weekend Days & Holiday Ranges,
// dispatches in bounded concurrent batches with atomic Redis Hash updates, and fails closed in production.
const {
  loadSubscriptions,
  markSubscriptionsSentBatch,
  removeSubscriptionsByFieldKeys,
  makeSubscriptionFieldKey,
  shouldSendClassReminder,
  getVapidConfig,
  safeTokenEqual
} = require('./_push-store');
const { enforcePayloadSize } = require('./_validate');

const DEFAULT_BATCH_CONCURRENCY = 16;

async function runPushCronSweep(options) {
  const opts = options || {};
  const windowMinutes = typeof opts.windowMinutes === 'number' ? opts.windowMinutes : 15;
  const batchConcurrency = Math.max(
    1,
    Math.min(50, Number(opts.batchConcurrency) || DEFAULT_BATCH_CONCURRENCY)
  );

  const vapid = getVapidConfig();
  if (!vapid.configured) {
    if (!opts.silentWhenUnconfigured) {
      console.warn('[push-cron] VAPID keys not configured on server.');
    }
    return { ok: false, status: 503, error: 'VAPID keys not configured on server' };
  }

  let webpush = opts.webpush;
  if (!webpush) {
    try {
      webpush = require('web-push');
    } catch {
      return { ok: false, status: 500, error: 'web-push package is not installed' };
    }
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
    due: 0,
    batches: 0,
    sent: 0,
    suppressedWeekend: 0,
    suppressedHoliday: 0,
    skippedAlreadySent: 0,
    skippedTime: 0,
    expiredRemoved: 0,
    errors: 0
  };

  // Partition due reminders before dispatching in bounded concurrent batches
  const dueItems = [];
  for (const entry of list) {
    const decision = shouldSendClassReminder(entry, now, windowMinutes);
    if (!decision.send) {
      if (decision.reason === 'weekend') stats.suppressedWeekend++;
      else if (decision.reason === 'holiday') stats.suppressedHoliday++;
      else if (decision.reason === 'already_sent') stats.skippedAlreadySent++;
      else stats.skippedTime++;
      continue;
    }
    dueItems.push({ entry, decision });
  }
  stats.due = dueItems.length;

  for (let offset = 0; offset < dueItems.length; offset += batchConcurrency) {
    const chunk = dueItems.slice(offset, offset + batchConcurrency);
    stats.batches++;

    const settled = await Promise.allSettled(
      chunk.map(async ({ entry, decision }) => {
        const isAr = entry.lang !== 'en';
        const payload = JSON.stringify({
          title: isAr ? `موعد حلقة ${entry.className}` : `Class Reminder: ${entry.className}`,
          body:  isAr ? 'حان وقت الحلقة — اضغط لفتح قائمة الطلاب وتسجيل الحضور.' : 'Class time has started — tap to open your student list.',
          url:   `class.html?classId=${encodeURIComponent(entry.classId)}`,
          tag:   `class-reminder-${entry.classId}-${decision.zoned.dateStr}`
        });
        await webpush.sendNotification(entry.subscription, payload);
        return { entry, sentDateStr: decision.zoned.dateStr };
      })
    );

    const sentBatch = [];
    const expiredFieldKeys = [];

    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      const { entry } = chunk[i];
      if (outcome.status === 'fulfilled') {
        sentBatch.push(outcome.value);
      } else {
        const err = outcome.reason;
        const code = err && err.statusCode;
        if (code === 404 || code === 410) {
          expiredFieldKeys.push(entry._fieldKey || makeSubscriptionFieldKey(entry.endpoint, entry.classId));
        } else {
          console.error('[push-cron] send failed:', err && err.message ? err.message : err);
          stats.errors++;
        }
      }
    }

    // Persist sent dates & purge expired subscriptions atomically after each batch
    if (sentBatch.length > 0) {
      try {
        await markSubscriptionsSentBatch(sentBatch);
        stats.sent += sentBatch.length;
      } catch (saveErr) {
        console.error('[push-cron] Failed to persist batch lastSentDate:', saveErr && saveErr.message ? saveErr.message : saveErr);
        stats.errors += sentBatch.length;
      }
    }

    if (expiredFieldKeys.length > 0) {
      try {
        const removed = await removeSubscriptionsByFieldKeys(expiredFieldKeys);
        stats.expiredRemoved += removed || expiredFieldKeys.length;
      } catch (delErr) {
        console.error('[push-cron] Failed to purge expired subscriptions batch:', delErr && delErr.message ? delErr.message : delErr);
        stats.errors += expiredFieldKeys.length;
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

  if (!enforcePayloadSize(req, res, 4096)) return;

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
pushCronHandler.DEFAULT_BATCH_CONCURRENCY = DEFAULT_BATCH_CONCURRENCY;
module.exports = pushCronHandler;
