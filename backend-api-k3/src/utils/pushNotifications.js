const db = require('../config/db');
const { getMessagingService } = require('../config/firebaseAdmin');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// Sends a push to every registered device of the given users, honoring their
// tbl_notification_settings opt-out (a missing row means "enabled", matching
// profileController.getNotificationSettings' defaults). Best-effort: logs and
// swallows failures so a push problem never breaks the caller's request.
// `channelId` routes the notification through a specific Android channel the
// app has created (e.g. 'sos-alerts', configured with max importance + sound
// so it actually rings instead of a silent default-channel notification).
async function sendPushToUsers(userIds, { title, body, data = {} }, settingsColumn = null, channelId = null) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (ids.length === 0) return;

  try {
    let targetIds = ids;
    if (settingsColumn) {
      const optedOutRows = await q(
        `SELECT user_id FROM tbl_notification_settings WHERE user_id IN (?) AND ${settingsColumn} = false`,
        [ids],
      );
      const optedOut = new Set(optedOutRows.map((r) => r.user_id));
      targetIds = ids.filter((id) => !optedOut.has(id));
    }
    if (targetIds.length === 0) return;

    const tokenRows = await q('SELECT fcm_token FROM tbl_device_tokens WHERE user_id IN (?)', [targetIds]);
    if (tokenRows.length === 0) return;

    const tokens = tokenRows.map((r) => r.fcm_token);
    // FCM data payload values must all be strings.
    const stringData = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value)]));

    const result = await getMessagingService().sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: stringData,
      // Without explicit high priority, Android can defer delivery while the
      // app is backgrounded/killed (Doze mode) — SOS alerts and chat pings
      // need to wake the device immediately, not wait for the next app open.
      android: {
        priority: 'high',
        notification: {
          priority: 'max',
          defaultVibrateTimings: true,
          visibility: 'public',
          ...(channelId ? { channelId } : {}),
        },
      },
    });

    if (result.failureCount > 0) {
      const staleTokens = [];
      result.responses.forEach((response, index) => {
        if (response.success) return;
        console.error(`sendPushToUsers: push to token ${tokens[index].slice(0, 12)}... failed:`, response.error?.message);
        if (['messaging/registration-token-not-registered', 'messaging/invalid-argument'].includes(response.error?.code)) {
          staleTokens.push(tokens[index]);
        }
      });
      // Prune tokens FCM says are dead/invalid so future sends don't keep retrying them.
      if (staleTokens.length > 0) {
        await q('DELETE FROM tbl_device_tokens WHERE fcm_token IN (?)', [staleTokens]);
      }
    }
  } catch (err) {
    console.error('sendPushToUsers error:', err.message);
  }
}

module.exports = { sendPushToUsers };
