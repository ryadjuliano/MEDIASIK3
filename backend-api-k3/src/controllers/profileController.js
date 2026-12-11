const bcrypt = require('bcryptjs');
const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// PUT /profile { name, email }
exports.updateProfile = async (req, res) => {
  const { name, email } = req.body;
  if (!name) return res.status(400).json({ message: 'name is required' });

  try {
    await db.promise().query('UPDATE tbl_users SET name = ?, email = ? WHERE id = ?', [
      name,
      email || null,
      req.user.id,
    ]);
    const [row] = await q('SELECT id, name, email, phone, avatar_url FROM tbl_users WHERE id = ?', [req.user.id]);
    res.json({ id: row.id, name: row.name, email: row.email, phone: row.phone, avatarUrl: row.avatar_url });
  } catch (err) {
    console.error('updateProfile error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /profile/change-password { currentPassword, newPassword }
// Phone-OTP users have no existing password, so currentPassword is only
// verified when one is already set.
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword) return res.status(400).json({ message: 'newPassword is required' });

  try {
    const [row] = await q('SELECT password FROM tbl_users WHERE id = ?', [req.user.id]);

    if (row.password) {
      const isMatch = await bcrypt.compare(currentPassword || '', row.password);
      if (!isMatch) return res.status(400).json({ message: 'Password saat ini salah' });
    }

    const hashed = await bcrypt.hash(newPassword, await bcrypt.genSalt(10));
    await db.promise().query('UPDATE tbl_users SET password = ? WHERE id = ?', [hashed, req.user.id]);
    res.json({ message: 'Password berhasil diubah' });
  } catch (err) {
    console.error('changePassword error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

const DEFAULT_NOTIFICATION_SETTINGS = {
  sosAlerts: true,
  briefingReminders: true,
  attendanceReminders: true,
  chatMessages: true,
  regulationUpdates: true,
};

// GET /profile/notification-settings
exports.getNotificationSettings = async (req, res) => {
  try {
    const [row] = await q('SELECT * FROM tbl_notification_settings WHERE user_id = ?', [req.user.id]);
    if (!row) return res.json(DEFAULT_NOTIFICATION_SETTINGS);

    res.json({
      sosAlerts: !!row.sos_alerts,
      briefingReminders: !!row.briefing_reminders,
      attendanceReminders: !!row.attendance_reminders,
      chatMessages: !!row.chat_messages,
      regulationUpdates: !!row.regulation_updates,
    });
  } catch (err) {
    console.error('getNotificationSettings error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /profile/notification-settings { sosAlerts, briefingReminders, attendanceReminders, chatMessages, regulationUpdates }
exports.updateNotificationSettings = async (req, res) => {
  const settings = { ...DEFAULT_NOTIFICATION_SETTINGS, ...req.body };

  try {
    await db.promise().query(
      `INSERT INTO tbl_notification_settings
         (user_id, sos_alerts, briefing_reminders, attendance_reminders, chat_messages, regulation_updates)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         sos_alerts = EXCLUDED.sos_alerts, briefing_reminders = EXCLUDED.briefing_reminders,
         attendance_reminders = EXCLUDED.attendance_reminders, chat_messages = EXCLUDED.chat_messages,
         regulation_updates = EXCLUDED.regulation_updates`,
      [
        req.user.id,
        settings.sosAlerts,
        settings.briefingReminders,
        settings.attendanceReminders,
        settings.chatMessages,
        settings.regulationUpdates,
      ],
    );
    res.json(settings);
  } catch (err) {
    console.error('updateNotificationSettings error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /profile/device-token { fcmToken, platform } — registers/refreshes
// this device's push token against the logged-in user. Called once after
// every successful login (see mobile's src/modules/profile/api/profileApi.js).
exports.registerDeviceToken = async (req, res) => {
  const { fcmToken, platform } = req.body;
  if (!fcmToken) return res.status(400).json({ message: 'fcmToken is required' });

  try {
    await db.promise().query(
      `INSERT INTO tbl_device_tokens (user_id, fcm_token, platform)
       VALUES (?, ?, ?)
       ON CONFLICT (fcm_token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform`,
      [req.user.id, fcmToken, platform || null],
    );
    res.json({ message: 'Device token registered' });
  } catch (err) {
    console.error('registerDeviceToken error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
