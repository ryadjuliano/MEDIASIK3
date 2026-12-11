const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

const toCompanyShape = (r) => ({
  id: r.id,
  name: r.name,
  hseId: r.hse_id,
  hseName: r.hse_name,
  createdAt: r.created_at,
});

// GET /admin/companies — hse sees only companies they own; super_admin sees
// every company, joined with the owning HSE's name for oversight.
exports.getCompanies = async (req, res) => {
  try {
    const rows =
      req.user.role === 'hse'
        ? await q('SELECT * FROM tbl_companies WHERE hse_id = ? ORDER BY created_at DESC', [req.user.id])
        : await q(
            `SELECT c.*, u.name AS hse_name FROM tbl_companies c
             JOIN tbl_users u ON u.id = c.hse_id
             ORDER BY c.created_at DESC`,
          );

    res.json({ items: rows.map(toCompanyShape) });
  } catch (err) {
    console.error('getCompanies error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /admin/companies { name, hseId? }
// hse: hseId is forced to req.user.id regardless of what's posted.
// super_admin: hseId is required and must reference an existing hse user.
exports.createCompany = async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ message: 'name is required' });

  try {
    let hseId = req.user.id;

    if (req.user.role === 'super_admin') {
      hseId = req.body.hseId;
      if (!hseId) return res.status(400).json({ message: 'hseId is required' });

      const [hseUser] = await db.promise().query("SELECT id FROM tbl_users WHERE id = ? AND role = 'hse'", [hseId]);
      if (hseUser.length === 0) {
        return res.status(400).json({ message: 'hseId tidak valid — user tersebut bukan HSE' });
      }
    }

    const [existing] = await db
      .promise()
      .query('SELECT id FROM tbl_companies WHERE hse_id = ? AND name = ?', [hseId, name]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Perusahaan dengan nama ini sudah terdaftar untuk HSE tersebut' });
    }

    const [result] = await db
      .promise()
      .query('INSERT INTO tbl_companies (name, hse_id) VALUES (?, ?) RETURNING id', [name, hseId]);

    res.status(201).json({ id: result.insertId, name, hseId, createdAt: new Date() });
  } catch (err) {
    console.error('createCompany error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
