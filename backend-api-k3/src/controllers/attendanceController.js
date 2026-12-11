const db = require('../config/db');
const { toMysqlDatetime } = require('../utils/dateUtils');

const toRecord = (photoUri, timestamp, lat, lng, accuracy) => {
  if (!timestamp) return null;
  return {
    photoUri,
    timestamp,
    location: lat != null ? { latitude: Number(lat), longitude: Number(lng), accuracy: accuracy != null ? Number(accuracy) : null } : null,
  };
};

const toAttendanceShape = (row) => ({
  id: row.id,
  date: row.attendance_date,
  checkIn: toRecord(row.checkin_image, row.checkin_time, row.checkin_lat, row.checkin_lng, row.checkin_accuracy),
  checkOut: toRecord(row.checkout_image, row.checkout_time, row.checkout_lat, row.checkout_lng, row.checkout_accuracy),
});

// GET /attendance/today
exports.getTodayAttendance = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM tbl_attendance WHERE user_id = ? AND attendance_date = CURRENT_DATE', [req.user.id]);

    if (rows.length === 0) return res.json({ checkIn: null, checkOut: null });
    res.json(toAttendanceShape(rows[0]));
  } catch (err) {
    console.error('getTodayAttendance error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /attendance/history?page=
exports.getAttendanceHistory = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  try {
    const [rows] = await db
      .promise()
      .query(
        'SELECT * FROM tbl_attendance WHERE user_id = ? ORDER BY attendance_date DESC LIMIT ? OFFSET ?',
        [req.user.id, pageSize + 1, offset],
      );

    const hasMore = rows.length > pageSize;
    res.json({ items: rows.slice(0, pageSize).map(toAttendanceShape), hasMore });
  } catch (err) {
    console.error('getAttendanceHistory error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /attendance/:id
exports.getAttendanceDetail = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM tbl_attendance WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);

    if (rows.length === 0) return res.status(404).json({ message: 'Attendance record not found' });
    res.json(toAttendanceShape(rows[0]));
  } catch (err) {
    console.error('getAttendanceDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /attendance/check-in { photoUri, location: {latitude,longitude,accuracy}, timestamp }
exports.checkIn = async (req, res) => {
  const { photoUri, location, timestamp } = req.body;
  if (!location || !timestamp) {
    return res.status(400).json({ message: 'location and timestamp are required' });
  }

  try {
    // A welder must already be assigned to a registered company by their HSE
    // before they can check in — checked fresh against the DB (not the JWT)
    // since a company assignment can change without forcing a re-login.
    if (req.user.role === 'welder') {
      const [[userRow]] = await db.promise().query('SELECT company_id FROM tbl_users WHERE id = ?', [req.user.id]);
      if (!userRow?.company_id) {
        return res
          .status(400)
          .json({ message: 'Anda belum terdaftar di perusahaan manapun. Hubungi HSE Anda untuk didaftarkan.' });
      }
    }

    await db.promise().query(
      `INSERT INTO tbl_attendance (user_id, attendance_date, checkin_time, checkin_lat, checkin_lng, checkin_accuracy, checkin_image)
       VALUES (?, CURRENT_DATE, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, attendance_date) DO UPDATE SET checkin_time = EXCLUDED.checkin_time, checkin_lat = EXCLUDED.checkin_lat,
         checkin_lng = EXCLUDED.checkin_lng, checkin_accuracy = EXCLUDED.checkin_accuracy, checkin_image = EXCLUDED.checkin_image`,
      [req.user.id, toMysqlDatetime(timestamp), location.latitude, location.longitude, location.accuracy || null, photoUri || null],
    );
    res.status(201).json({ message: 'Check-in berhasil' });
  } catch (err) {
    console.error('checkIn error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /attendance/check-out { photoUri, location, timestamp }
exports.checkOut = async (req, res) => {
  const { photoUri, location, timestamp } = req.body;
  if (!location || !timestamp) {
    return res.status(400).json({ message: 'location and timestamp are required' });
  }

  try {
    const [existing] = await db
      .promise()
      .query('SELECT id FROM tbl_attendance WHERE user_id = ? AND attendance_date = CURRENT_DATE', [req.user.id]);

    if (existing.length === 0) {
      return res.status(400).json({ message: 'Anda belum check-in hari ini' });
    }

    await db.promise().query(
      `UPDATE tbl_attendance
       SET checkout_time = ?, checkout_lat = ?, checkout_lng = ?, checkout_accuracy = ?, checkout_image = ?
       WHERE id = ?`,
      [toMysqlDatetime(timestamp), location.latitude, location.longitude, location.accuracy || null, photoUri || null, existing[0].id],
    );
    res.status(201).json({ message: 'Check-out berhasil' });
  } catch (err) {
    console.error('checkOut error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
