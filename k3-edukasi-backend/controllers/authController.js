const pool = require('../models/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ message: 'Data tidak lengkap' });
  }
  try {
    const [userExist] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (userExist.length > 0) {
      return res.status(409).json({ message: 'Username sudah terdaftar' });
    }
    const hashed = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [username, hashed, role]);
    res.status(201).json({ message: 'User berhasil didaftarkan' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Data tidak lengkap' });
  try {
    const [user] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (user.length === 0) return res.status(401).json({ message: 'User tidak ditemukan' });
    const match = await bcrypt.compare(password, user[0].password);
    if (!match) return res.status(401).json({ message: 'Password salah' });

    const token = jwt.sign({ id: user[0].id, username, role: user[0].role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.verifyToken = (req, res) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(401).json({ message: 'Token tidak ditemukan' });

  jwt.verify(token.split(' ')[1], process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Token tidak valid' });
    res.json({ decoded });
  });
};