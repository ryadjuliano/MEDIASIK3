const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// GET /regulations?search=&bookmarkedOnly=
exports.getRegulationList = async (req, res) => {
  const search = req.query.search ? `%${req.query.search}%` : null;
  const bookmarkedOnly = req.query.bookmarkedOnly === 'true' || req.query.bookmarkedOnly === '1';

  try {
    const rows = await q(
      `SELECT t.id, t.title, c.name AS category_name,
              EXISTS(SELECT 1 FROM tbl_content_bookmarks b WHERE b.content_id = t.id AND b.user_id = ?) AS is_bookmarked
       FROM tbl_threats t
       LEFT JOIN tbl_categories c ON c.id = t.category_id
       WHERE t.module = 'regulation' ${search ? 'AND t.title LIKE ?' : ''}
       ORDER BY t.created_at DESC`,
      [req.user.id, ...(search ? [search] : [])],
    );

    const items = rows
      .filter((r) => !bookmarkedOnly || r.is_bookmarked)
      .map((r) => ({ id: r.id, title: r.title, category: r.category_name, isBookmarked: !!r.is_bookmarked }));

    res.json({ items });
  } catch (err) {
    console.error('getRegulationList error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /regulations/:id
exports.getRegulationDetail = async (req, res) => {
  try {
    const [row] = await q(
      `SELECT t.*, c.name AS category_name FROM tbl_threats t
       LEFT JOIN tbl_categories c ON c.id = t.category_id
       WHERE t.id = ? AND t.module = 'regulation'`,
      [req.params.id],
    );
    if (!row) return res.status(404).json({ message: 'Regulation not found' });

    const [bookmark] = await q('SELECT 1 FROM tbl_content_bookmarks WHERE content_id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);

    res.json({
      id: row.id,
      title: row.title,
      category: row.category_name,
      content: row.description,
      pdfUrl: row.pdf_url,
      isBookmarked: !!bookmark,
    });
  } catch (err) {
    console.error('getRegulationDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /regulations { title, categoryId, content, pdfUrl } — admin-k3 only
exports.createRegulation = async (req, res) => {
  const { title, categoryId, content, pdfUrl } = req.body;
  if (!title || !categoryId) return res.status(400).json({ message: 'title and categoryId are required' });

  try {
    const [result] = await db.promise().query(
      `INSERT INTO tbl_threats (category_id, user_id, title, description, module, content_type, pdf_url, created_at)
       VALUES (?, ?, ?, ?, 'regulation', 'article', ?, NOW()) RETURNING id`,
      [categoryId, req.user.id, title, content || null, pdfUrl || null],
    );

    const [row] = await q(
      `SELECT t.*, c.name AS category_name FROM tbl_threats t
       LEFT JOIN tbl_categories c ON c.id = t.category_id
       WHERE t.id = ?`,
      [result.insertId],
    );
    res.status(201).json({
      id: row.id,
      title: row.title,
      category: row.category_name,
      content: row.description,
      pdfUrl: row.pdf_url,
      isBookmarked: false,
    });
  } catch (err) {
    console.error('createRegulation error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /regulations/:id/bookmark — toggles on/off
exports.toggleRegulationBookmark = async (req, res) => {
  try {
    const [existing] = await q('SELECT 1 FROM tbl_content_bookmarks WHERE content_id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);

    if (existing) {
      await db
        .promise()
        .query('DELETE FROM tbl_content_bookmarks WHERE content_id = ? AND user_id = ?', [
          req.params.id,
          req.user.id,
        ]);
      return res.json({ isBookmarked: false });
    }

    await db
      .promise()
      .query('INSERT INTO tbl_content_bookmarks (content_id, user_id) VALUES (?, ?)', [req.params.id, req.user.id]);
    res.json({ isBookmarked: true });
  } catch (err) {
    console.error('toggleRegulationBookmark error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
