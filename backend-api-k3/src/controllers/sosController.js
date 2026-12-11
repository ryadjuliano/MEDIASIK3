const db = require('../config/db');
const { toMysqlDatetime } = require('../utils/dateUtils');
const { sendPushToUsers } = require('../utils/pushNotifications');

const toSosShape = (row) => ({
  id: row.id,
  status: row.status,
  note: row.note,
  emergencyType: row.emergency_type,
  location: { latitude: Number(row.lat), longitude: Number(row.lng), accuracy: row.accuracy != null ? Number(row.accuracy) : null },
  createdAt: row.created_at,
});

// Employees whose today's attendance check-in puts them within RADIUS_METERS
// of the SOS location — used as a stand-in for "current location" since the
// app doesn't do continuous background tracking (see 30m-radius requirement).
const RADIUS_METERS = 30;

const findNearbyEmployeeIds = async (lat, lng, excludeUserId) => {
  // Postgres (unlike MySQL) won't resolve a SELECT-list alias inside HAVING,
  // so the distance filter has to apply to a derived table instead.
  const [rows] = await db.promise().query(
    `SELECT sub.user_id FROM (
       SELECT a.user_id,
         (6371000 * acos(
           LEAST(1, GREATEST(-1,
             cos(radians(?)) * cos(radians(a.checkin_lat)) * cos(radians(a.checkin_lng) - radians(?)) +
             sin(radians(?)) * sin(radians(a.checkin_lat))
           ))
         )) AS distance_meters
       FROM tbl_attendance a
       WHERE a.attendance_date = CURRENT_DATE AND a.checkin_lat IS NOT NULL AND a.user_id != ?
     ) sub
     WHERE sub.distance_meters <= ?`,
    [lat, lng, lat, excludeUserId, RADIUS_METERS],
  );
  return rows.map((r) => r.user_id);
};

// GET /sos/active — the requesting user's own most recent unresolved SOS.
// (HSE/SuperAdmin monitoring of *all* active cases isn't wired in the mobile
// app yet — SosHomeScreen reuses this same single-record query for every role.)
exports.getActiveSos = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query(
        "SELECT * FROM tbl_sos WHERE user_id = ? AND status != 'resolved' ORDER BY created_at DESC LIMIT 1",
        [req.user.id],
      );
    res.json(rows.length ? toSosShape(rows[0]) : null);
  } catch (err) {
    console.error('getActiveSos error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /sos/:id
exports.getSosDetail = async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM tbl_sos WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'SOS not found' });

    const [timeline] = await db
      .promise()
      .query('SELECT label, icon, created_at FROM tbl_sos_timeline WHERE sos_id = ? ORDER BY created_at ASC', [
        req.params.id,
      ]);

    res.json({
      ...toSosShape(rows[0]),
      timeline: timeline.map((t) => ({ label: t.label, icon: t.icon, timestamp: t.created_at })),
    });
  } catch (err) {
    console.error('getSosDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /sos/history?page=
exports.getSosHistory = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM tbl_sos WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [
        req.user.id,
        pageSize + 1,
        offset,
      ]);

    const hasMore = rows.length > pageSize;
    res.json({ items: rows.slice(0, pageSize).map(toSosShape), hasMore });
  } catch (err) {
    console.error('getSosHistory error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /sos/emergency-types
const EMERGENCY_TYPES = [
  { value: 'fire', label: 'Kebakaran' },
  { value: 'explosion', label: 'Ledakan' },
  { value: 'fall_from_height', label: 'Terjatuh dari Ketinggian' },
  { value: 'struck_by_steel_plate', label: 'Tertimpa Plat Baja' },
];

exports.getEmergencyTypes = async (req, res) => {
  res.json({ items: EMERGENCY_TYPES });
};

// POST /sos { location: {latitude,longitude,accuracy}, note, emergencyType }
exports.createSos = async (req, res) => {
  const { location, note, emergencyType } = req.body;
  if (!location) {
    return res.status(400).json({ message: 'location is required' });
  }

  try {
    const [result] = await db
      .promise()
      .query(
        'INSERT INTO tbl_sos (user_id, lat, lng, accuracy, note, emergency_type, status) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
        [req.user.id, location.latitude, location.longitude, location.accuracy || null, note || null, emergencyType || null, 'active'],
      );

    await db
      .promise()
      .query('INSERT INTO tbl_sos_timeline (sos_id, label, icon, created_at) VALUES (?, ?, ?, ?)', [
        result.insertId,
        'SOS dikirim',
        'sos',
        toMysqlDatetime(new Date()),
      ]);

    const [rows] = await db.promise().query('SELECT * FROM tbl_sos WHERE id = ?', [result.insertId]);
    res.status(201).json(toSosShape(rows[0]));

    // Fire-and-forget: notify every HSE + super_admin (always) plus any
    // employee whose today's check-in puts them within 30m of this SOS —
    // merged into a single recipient set so nobody is pushed twice, routed
    // through the 'sos-alerts' Android channel so it actually rings even in
    // the foreground/background instead of a silent default notification.
    Promise.all([
      db.promise().query("SELECT id FROM tbl_users WHERE role IN ('hse', 'super_admin')").then(([rows]) => rows.map((r) => r.id)),
      findNearbyEmployeeIds(location.latitude, location.longitude, req.user.id),
    ])
      .then(([responderIds, nearbyIds]) =>
        sendPushToUsers(
          [...responderIds, ...nearbyIds],
          {
            title: 'SOS Darurat',
            body: `${req.user.name} mengirim sinyal SOS darurat`,
            data: { screen: 'SosDetail', id: result.insertId, type: 'sos_alert' },
          },
          'sos_alerts',
          'sos-alerts',
        ),
      )
      .catch((err) => console.error('createSos push error:', err.message));
  } catch (err) {
    console.error('createSos error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
