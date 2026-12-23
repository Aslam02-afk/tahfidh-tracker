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
const { getRequestId, logEvent, notifyServerAlert } = require('./_logger');

const DEFAULT_BATCH_CONCURRENCY = 16;
const DEFAULT_WINDOW_MINUTES    = 60;
const DEFAULT_PUSH_TTL_SECONDS  = 3600;
const PUSH_SEND_OPTIONS = Object.freeze({
  TTL: DEFAULT_PUSH_TTL_SECONDS,
  urgency: 'high',
  headers: { Urgency: 'high' }
});

async function runPushCronSweep(options) {
  const opts = options || {};
  const windowMinutes = typeof opts.windowMinutes === 'number' ? opts.windowMinutes : DEFAULT_WINDOW_MINUTES;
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

  const startedAt = Date.now();
  let list;
  try {
    list = await loadSubscriptions();
  } catch (err) {
    const errMsg = err && err.message ? err.message : String(err);
    logEvent('error', '/api/push-cron', 'Failed to load subscriptions (aborting sweep safely)', {
      error: errMsg,
      durationMs: Date.now() - startedAt
    });
    if (!opts.suppressAlerts) {
      await notifyServerAlert('push-cron storage read failure', { error: errMsg });
    }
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
        const sentAt = Date.now();
        const payload = JSON.stringify({
          title: isAr ? `موعد حلقة ${entry.className}` : `Class Reminder: ${entry.className}`,
          body:  isAr ? 'حان وقت الحلقة — اضغط لفتح قائمة الطلاب وتسجيل الحضور.' : 'Class time has started — tap to open your student list.',
          url:   `class.html?classId=${encodeURIComponent(entry.classId)}`,
          tag:   `class-reminder-${entry.classId}-${decision.zoned.dateStr}`,
          renotify: true,
          sentAt,
          scheduledTime: entry.reminderTime
        });
        await webpush.sendNotification(entry.subscription, payload, PUSH_SEND_OPTIONS);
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
          logEvent('error', '/api/push-cron', 'Web Push delivery failed for subscription', {
            classId: entry.classId,
            statusCode: code || null,
            error: err && err.message ? err.message : String(err)
          });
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
        logEvent('error', '/api/push-cron', 'Failed to persist batch lastSentDate', {
          count: sentBatch.length,
          error: saveErr && saveErr.message ? saveErr.message : String(saveErr)
        });
        stats.errors += sentBatch.length;
      }
    }

    if (expiredFieldKeys.length > 0) {
      try {
        const removed = await removeSubscriptionsByFieldKeys(expiredFieldKeys);
        stats.expiredRemoved += removed || expiredFieldKeys.length;
      } catch (delErr) {
        logEvent('error', '/api/push-cron', 'Failed to purge expired subscriptions batch', {
          count: expiredFieldKeys.length,
          error: delErr && delErr.message ? delErr.message : String(delErr)
        });
        stats.errors += expiredFieldKeys.length;
      }
    }
  }

  const durationMs = Date.now() - startedAt;
  if (stats.sent > 0 || stats.expiredRemoved > 0 || stats.errors > 0) {
    logEvent(stats.errors > 0 ? 'warn' : 'info', '/api/push-cron', 'Push cron sweep complete', {
      stats,
      durationMs
    });
  }
  if (stats.errors > 0 && !opts.suppressAlerts) {
    await notifyServerAlert('push-cron completed with errors', { stats, durationMs });
  }

  return { ok: true, status: 200, stats };
}

const pushCronHandler = async (req, res) => {
  const requestId = getRequestId(req);
  const startedAt = Date.now();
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
    logEvent('error', '/api/push-cron', 'Blocked: CRON_SECRET is not configured in production', {
      requestId,
      status: 503
    });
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
      logEvent('warn', '/api/push-cron', 'Unauthorized cron attempt', { requestId, status: 401 });
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
  }

  const result = await runPushCronSweep({ windowMinutes: DEFAULT_WINDOW_MINUTES });
  if (!result.ok) {
    logEvent('error', '/api/push-cron', 'Cron request failed', {
      requestId,
      status: result.status || 500,
      error: result.error,
      durationMs: Date.now() - startedAt
    });
    return res.status(result.status || 500).json({ ok: false, error: result.error });
  }
  return res.status(200).json({ ok: true, stats: result.stats });
};

pushCronHandler.runPushCronSweep = runPushCronSweep;
pushCronHandler.DEFAULT_BATCH_CONCURRENCY = DEFAULT_BATCH_CONCURRENCY;
pushCronHandler.DEFAULT_WINDOW_MINUTES = DEFAULT_WINDOW_MINUTES;
pushCronHandler.DEFAULT_PUSH_TTL_SECONDS = DEFAULT_PUSH_TTL_SECONDS;
pushCronHandler.PUSH_SEND_OPTIONS = PUSH_SEND_OPTIONS;
module.exports = pushCronHandler;
