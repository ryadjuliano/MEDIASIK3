const db = require('../config/db');
const { sendPushToUsers } = require('../utils/pushNotifications');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

const withAckFlag = async (rows, userId) => {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const acked = await q(
    `SELECT briefing_id FROM tbl_briefing_acknowledgements WHERE user_id = ? AND briefing_id IN (${ids.map(() => '?').join(',')})`,
    [userId, ...ids],
  );
  const ackedIds = new Set(acked.map((a) => a.briefing_id));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    audioUrl: r.audio_url,
    scheduledAt: r.scheduled_at,
    isAcknowledged: ackedIds.has(r.id),
  }));
};

// GET /briefings
exports.getBriefings = async (req, res) => {
  try {
    const active = await q(
      'SELECT * FROM tbl_briefings WHERE scheduled_at <= NOW() AND (ends_at IS NULL OR ends_at >= NOW()) ORDER BY scheduled_at DESC',
    );
    const upcoming = await q('SELECT * FROM tbl_briefings WHERE scheduled_at > NOW() ORDER BY scheduled_at ASC');
    const history = await q(
      'SELECT * FROM tbl_briefings WHERE ends_at IS NOT NULL AND ends_at < NOW() ORDER BY scheduled_at DESC',
    );

    res.json({
      active: await withAckFlag(active, req.user.id),
      upcoming: await withAckFlag(upcoming, req.user.id),
      history: await withAckFlag(history, req.user.id),
    });
  } catch (err) {
    console.error('getBriefings error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /briefings/:id
exports.getBriefingDetail = async (req, res) => {
  try {
    const [row] = await q('SELECT * FROM tbl_briefings WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ message: 'Briefing not found' });

    const [acked] = await q(
      'SELECT 1 FROM tbl_briefing_acknowledgements WHERE briefing_id = ? AND user_id = ?',
      [req.params.id, req.user.id],
    );

    res.json({
      id: row.id,
      title: row.title,
      content: row.content,
      audioUrl: row.audio_url,
      scheduledAt: row.scheduled_at,
      isAcknowledged: !!acked,
    });
  } catch (err) {
    console.error('getBriefingDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /briefings { title, content, audioUrl, scheduledAt, endsAt } — admin-k3 only
exports.createBriefing = async (req, res) => {
  const { title, content, audioUrl, scheduledAt, endsAt } = req.body;
  if (!title || !scheduledAt) return res.status(400).json({ message: 'title and scheduledAt are required' });

  try {
    const [result] = await db.promise().query(
      'INSERT INTO tbl_briefings (title, content, audio_url, scheduled_at, ends_at) VALUES (?, ?, ?, ?, ?) RETURNING id',
      [title, content || null, audioUrl || null, new Date(scheduledAt), endsAt ? new Date(endsAt) : null],
    );
    const [row] = await q('SELECT * FROM tbl_briefings WHERE id = ?', [result.insertId]);
    res.status(201).json({
      id: row.id,
      title: row.title,
      content: row.content,
      audioUrl: row.audio_url,
      scheduledAt: row.scheduled_at,
      endsAt: row.ends_at,
    });

    // Fire-and-forget: briefings have no separate draft/publish step, so
    // admin-k3 submitting this form IS the "push" action — notify every
    // active user's device(s) right away, same pattern as SOS/HSE chat.
    db.promise()
      .query("SELECT id FROM tbl_users WHERE account_status = 'active'")
      .then(([users]) =>
        sendPushToUsers(
          users.map((u) => u.id),
          {
            title: 'Briefing Baru',
            body: row.title,
            data: { screen: 'BriefingDetail', id: row.id, type: 'briefing' },
          },
          'briefing_reminders',
          'briefing-announcements',
        ),
      )
      .catch((err) => console.error('createBriefing push error:', err.message));
  } catch (err) {
    console.error('createBriefing error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /briefings/:id/acknowledge
exports.acknowledgeBriefing = async (req, res) => {
  try {
    await db
      .promise()
      .query('INSERT INTO tbl_briefing_acknowledgements (briefing_id, user_id) VALUES (?, ?) ON CONFLICT (briefing_id, user_id) DO NOTHING', [
        req.params.id,
        req.user.id,
      ]);
    res.status(201).json({ message: 'Acknowledged' });
  } catch (err) {
    console.error('acknowledgeBriefing error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
