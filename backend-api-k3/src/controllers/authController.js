const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { verifyFirebaseIdToken } = require('../config/firebaseAdmin');

const ACCESS_TOKEN_TTL = '1h';
const REFRESH_TOKEN_TTL_DAYS = 30;

const generateAccessToken = (user) =>
  jwt.sign(
    { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL },
  );

const issueRefreshToken = async (userId) => {
  const token = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db
    .promise()
    .query('INSERT INTO tbl_refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)', [
      userId,
      token,
      expiresAt,
    ]);
  return token;
};

const toSessionUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone,
  avatarUrl: row.avatar_url,
});

const buildSession = async (row) => {
  const token = generateAccessToken(row);
  const refreshToken = await issueRefreshToken(row.id);
  return {
    user: toSessionUser(row),
    role: row.role,
    status: row.account_status,
    token,
    refreshToken,
  };
};

// POST /auth/firebase-exchange { idToken }
// Verifies a Firebase phone-auth ID token, links/creates the matching
// tbl_users row, and issues this app's own access + refresh token.
exports.firebaseExchange = async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) {
    return res.status(400).json({ message: 'idToken is required' });
  }

  try {
    const decoded = await verifyFirebaseIdToken(idToken);
    const { uid, phone_number: phoneNumber } = decoded;

    const [existingByUid] = await db
      .promise()
      .query('SELECT * FROM tbl_users WHERE firebase_uid = ?', [uid]);

    if (existingByUid.length > 0) {
      return res.json(await buildSession(existingByUid[0]));
    }

    const [existingByPhone] = await db
      .promise()
      .query('SELECT * FROM tbl_users WHERE phone = ?', [phoneNumber]);

    if (existingByPhone.length > 0) {
      await db
        .promise()
        .query('UPDATE tbl_users SET firebase_uid = ? WHERE id = ?', [uid, existingByPhone[0].id]);
      return res.json(await buildSession({ ...existingByPhone[0], firebase_uid: uid }));
    }

    const [result] = await db.promise().query(
      `INSERT INTO tbl_users (name, phone, role, account_status, firebase_uid, created_at, status)
       VALUES (?, ?, 'welder', 'pending_approval', ?, ?, 1) RETURNING id`,
      ['Pengguna Baru', phoneNumber, uid, new Date()],
    );

    const [newUser] = await db.promise().query('SELECT * FROM tbl_users WHERE id = ?', [result.insertId]);
    res.status(201).json(await buildSession(newUser[0]));
  } catch (err) {
    console.error('firebaseExchange error:', err);
    res.status(401).json({ message: 'Verifikasi Firebase gagal', error: err.message });
  }
};

// POST /auth/refresh { refreshToken }
exports.refreshSession = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ message: 'refreshToken is required' });
  }

  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM tbl_refresh_tokens WHERE token = ?', [refreshToken]);

    const record = rows[0];
    if (!record || new Date(record.expires_at) < new Date()) {
      if (record) await db.promise().query('DELETE FROM tbl_refresh_tokens WHERE id = ?', [record.id]);
      return res.status(401).json({ message: 'Refresh token tidak valid atau kedaluwarsa' });
    }

    const [userRows] = await db.promise().query('SELECT * FROM tbl_users WHERE id = ?', [record.user_id]);
    if (userRows.length === 0) {
      return res.status(401).json({ message: 'User tidak ditemukan' });
    }

    await db.promise().query('DELETE FROM tbl_refresh_tokens WHERE id = ?', [record.id]);
    const token = generateAccessToken(userRows[0]);
    const newRefreshToken = await issueRefreshToken(userRows[0].id);
    res.json({ token, refreshToken: newRefreshToken });
  } catch (err) {
    console.error('refreshSession error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /auth/logout (protected)
exports.logout = async (req, res) => {
  try {
    await db.promise().query('DELETE FROM tbl_refresh_tokens WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Logged out' });
  } catch (err) {
    console.error('logout error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// Legacy email/password register — kept for backward compatibility; the
// mobile app's primary flow is firebaseExchange above.
exports.registerUser = async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please fill all required fields' });
  }

  try {
    const [existingUser] = await db.promise().query('SELECT * FROM tbl_users WHERE LOWER(email) = LOWER(?)', [email]);
    if (existingUser.length > 0) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db
      .promise()
      .query(
        'INSERT INTO tbl_users (name, email, password, phone, created_at, status) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
        [name, email, hashedPassword, phone || null, new Date(), 1],
      );

    const [newUser] = await db.promise().query('SELECT * FROM tbl_users WHERE id = ?', [result.insertId]);
    res.status(201).json(await buildSession(newUser[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    // MySQL's default collation compared email case-insensitively; Postgres
    // text comparison is case-sensitive by default, so this has to be explicit
    // now — otherwise a login with different letter-casing than what was
    // stored (or typed originally) would wrongly report "Invalid credentials".
    const [rows] = await db.promise().query('SELECT * FROM tbl_users WHERE LOWER(email) = LOWER(?)', [email]);
    if (rows.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password || '');
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    if (user.account_status !== 'active') {
      return res.status(403).json({ message: 'Akun Anda tidak aktif. Hubungi admin untuk mengaktifkan akun.' });
    }

    res.json(await buildSession(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /auth/login-phone { phone, password } — no OTP: looks the number up
// directly, verifies the password (set by an admin at creation time, default
// "123456" — see adminController.createUser), and issues a session if the
// account exists, the password matches, and it's active. Replaces the
// Firebase Phone Auth + OTP flow for everyday login (Firebase Auth is still
// used only where firebase-exchange is explicitly invoked, e.g. first-time
// signup); role is whatever's already stored on the account, so a Welder
// lands in the Welder navigator and an HSE account lands in the HSE one.
exports.loginWithPhone = async (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) {
    return res.status(400).json({ message: 'phone and password are required' });
  }

  try {
    const [rows] = await db.promise().query('SELECT * FROM tbl_users WHERE phone = ?', [phone]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Nomor HP belum terdaftar. Hubungi admin untuk didaftarkan.' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password || '');
    if (!isMatch) {
      return res.status(400).json({ message: 'Nomor HP atau password salah' });
    }

    if (user.account_status !== 'active') {
      return res.status(403).json({ message: 'Akun Anda belum aktif. Hubungi admin untuk mengaktifkan akun.' });
    }

    res.json(await buildSession(user));
  } catch (err) {
    console.error('loginWithPhone error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /auth/me (protected)
exports.getMe = async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM tbl_users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const row = rows[0];
    res.json({ user: toSessionUser(row), role: row.role, status: row.account_status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
