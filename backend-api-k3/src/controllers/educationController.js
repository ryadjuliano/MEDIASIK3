const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// `image` is now a full Supabase Storage URL (see storageUpload.js) for
// anything uploaded after the migration — only bare filenames from
// pre-migration rows still need the local-disk prefix.
const thumbnailUrl = (req, image) => {
  if (!image) return null;
  if (/^https?:\/\//.test(image)) return image;
  return `${req.protocol}://${req.get('host')}/uploads/threats/${image}`;
};

// GET /education?search=&page=
exports.getEducationList = async (req, res) => {
  const search = req.query.search ? `%${req.query.search}%` : null;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  try {
    const rows = await q(
      `SELECT id, title, description, content_type, image FROM tbl_threats
       WHERE module = 'education' ${search ? 'AND title LIKE ?' : ''}
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...(search ? [search] : []), pageSize + 1, offset],
    );

    const hasMore = rows.length > pageSize;
    res.json({
      items: rows.slice(0, pageSize).map((r) => ({
        id: r.id,
        title: r.title,
        subtitle: r.description,
        type: r.content_type,
        thumbnail: thumbnailUrl(req, r.image),
      })),
      hasMore,
    });
  } catch (err) {
    console.error('getEducationList error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /education/:id
exports.getEducationDetail = async (req, res) => {
  try {
    const [row] = await q("SELECT * FROM tbl_threats WHERE id = ? AND module = 'education'", [req.params.id]);
    if (!row) return res.status(404).json({ message: 'Content not found' });

    const [read] = await q('SELECT 1 FROM tbl_content_reads WHERE content_id = ? AND user_id = ?', [
      req.params.id,
      req.user.id,
    ]);

    res.json({
      id: row.id,
      title: row.title,
      type: row.content_type,
      content: row.description,
      videoUrl: row.video_url,
      pdfUrl: row.pdf_url,
      readTime: row.read_time,
      isRead: !!read,
    });
  } catch (err) {
    console.error('getEducationDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /education/mandatory
exports.getMandatoryReading = async (req, res) => {
  try {
    const rows = await q("SELECT id, title FROM tbl_threats WHERE module = 'education' AND is_mandatory = true");
    const reads = await q('SELECT content_id FROM tbl_content_reads WHERE user_id = ?', [req.user.id]);
    const readIds = new Set(reads.map((r) => r.content_id));

    res.json({ items: rows.map((r) => ({ id: r.id, title: r.title, isRead: readIds.has(r.id) })) });
  } catch (err) {
    console.error('getMandatoryReading error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /education/:id/read
exports.markEducationRead = async (req, res) => {
  try {
    await db
      .promise()
      .query('INSERT INTO tbl_content_reads (content_id, user_id) VALUES (?, ?) ON CONFLICT (content_id, user_id) DO NOTHING', [
        req.params.id,
        req.user.id,
      ]);
    res.status(201).json({ message: 'Marked as read' });
  } catch (err) {
    console.error('markEducationRead error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
