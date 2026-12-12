const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

const AUDIENCES = ['all', 'welder', 'family'];

const toItem = (r) => ({
  id: r.id,
  text: r.text,
  audience: r.audience,
  isActive: r.is_active,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

// GET /chat-templates — active templates for the caller's role (mobile).
exports.getMyTemplates = async (req, res) => {
  try {
    const rows = await q(
      `SELECT * FROM tbl_chat_templates
       WHERE is_active = true AND audience IN ('all', ?)
       ORDER BY sort_order ASC, id ASC`,
      [req.user.role],
    );
    res.json({ items: rows.map(toItem) });
  } catch (err) {
    console.error('getMyTemplates error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/chat-templates — all templates, incl. inactive.
exports.getAllTemplates = async (req, res) => {
  try {
    const rows = await q('SELECT * FROM tbl_chat_templates ORDER BY sort_order ASC, id ASC');
    res.json({ items: rows.map(toItem) });
  } catch (err) {
    console.error('getAllTemplates error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /admin/chat-templates { text, audience?, isActive?, sortOrder? }
exports.createTemplate = async (req, res) => {
  const text = String(req.body.text || '').trim();
  const audience = req.body.audience || 'all';
  if (!text) return res.status(400).json({ message: 'text is required' });
  if (!AUDIENCES.includes(audience)) return res.status(400).json({ message: 'audience tidak valid' });

  try {
    const [result] = await db
      .promise()
      .query(
        'INSERT INTO tbl_chat_templates (text, audience, is_active, sort_order) VALUES (?, ?, ?, ?) RETURNING id',
        [text, audience, req.body.isActive !== false, Number(req.body.sortOrder) || 0],
      );
    const [row] = await q('SELECT * FROM tbl_chat_templates WHERE id = ?', [result.insertId]);
    res.status(201).json(toItem(row));
  } catch (err) {
    console.error('createTemplate error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /admin/chat-templates/:id — partial update.
exports.updateTemplate = async (req, res) => {
  const fields = [];
  const params = [];

  if (req.body.text !== undefined) {
    const text = String(req.body.text).trim();
    if (!text) return res.status(400).json({ message: 'text tidak boleh kosong' });
    fields.push('text = ?');
    params.push(text);
  }
  if (req.body.audience !== undefined) {
    if (!AUDIENCES.includes(req.body.audience)) return res.status(400).json({ message: 'audience tidak valid' });
    fields.push('audience = ?');
    params.push(req.body.audience);
  }
  if (req.body.isActive !== undefined) {
    fields.push('is_active = ?');
    params.push(!!req.body.isActive);
  }
  if (req.body.sortOrder !== undefined) {
    fields.push('sort_order = ?');
    params.push(Number(req.body.sortOrder) || 0);
  }
  if (!fields.length) return res.status(400).json({ message: 'Tidak ada data untuk diubah' });

  try {
    await q(`UPDATE tbl_chat_templates SET ${fields.join(', ')} WHERE id = ?`, [...params, req.params.id]);
    const [row] = await q('SELECT * FROM tbl_chat_templates WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ message: 'Template tidak ditemukan' });
    res.json(toItem(row));
  } catch (err) {
    console.error('updateTemplate error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// DELETE /admin/chat-templates/:id
exports.deleteTemplate = async (req, res) => {
  try {
    await q('DELETE FROM tbl_chat_templates WHERE id = ?', [req.params.id]);
    res.json({ message: 'Template dihapus' });
  } catch (err) {
    console.error('deleteTemplate error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
