const db = require("../config/db");
const { uploadToSupabase } = require("../utils/storageUpload");

// ✅ GET semua threats (join kategori)
exports.getThreats = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query(`
        SELECT t.id, t.title, t.description, t.created_at, t.image,
               c.name AS category_name, t.category_id
        FROM tbl_threats t
        LEFT JOIN tbl_categories c ON t.category_id = c.id
        ORDER BY t.created_at DESC
      `);

    res.json(rows);
  } catch (err) {
    console.error("Error fetching threats:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ GET satu threat berdasarkan ID
exports.getThreatById = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query(
        `
        SELECT t.id, t.title, t.description, t.created_at,
               c.name AS category_name, t.category_id
        FROM tbl_threats t
        LEFT JOIN tbl_categories c ON t.category_id = c.id
        WHERE t.id = ?
        `,
        [req.params.id]
      );

    if (rows.length === 0)
      return res.status(404).json({ message: "Threat not found" });

    res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching threat:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ CREATE threat baru
exports.createThreat = async (req, res) => {
    
  const { title, description, category_id } = req.body;
  const file = req.file; // dari multer

   
//   console.log("Received createThreat request with image:", image);

  if (!title || !category_id) {
    return res
      .status(400)
      .json({ message: "Judul dan kategori harus diisi" });
  }

  try {
    const imageUrl = req.files?.image ? await uploadToSupabase('threats', req.files.image[0]) : null;
    const pdfUrl = req.files?.pdf ? await uploadToSupabase('threats', req.files.pdf[0]) : null;
    // Mobile only renders the PDF viewer when content_type === 'pdf'.
    const contentType = pdfUrl ? 'pdf' : 'article';
    const [result] = await db
      .promise()
      .query(
        `
        INSERT INTO tbl_threats (title, user_id,description, category_id, image, content_type, pdf_url, created_at)
        VALUES (?, ?, ?, ? , ?, ?, ?, ? ) RETURNING id
        `,
        [title, null, description || null, category_id, imageUrl, contentType, pdfUrl, new Date()]
      );

    const [newData] = await db
      .promise()
      .query(
        `
        SELECT t.id, t.title, t.description, t.created_at, 
               c.name AS category_name, t.category_id
        FROM tbl_threats t
        LEFT JOIN tbl_categories c ON t.category_id = c.id
        WHERE t.id = ?
        `,
        [result.insertId]
      );

    res.status(201).json({
      message: "Data threat berhasil disimpan",
      data: newData[0],
    });
  } catch (err) {
    console.error("Error creating threat:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ UPDATE threat
exports.updateThreat = async (req, res) => {
  const { id } = req.params;
  const { title, description, category_id } = req.body;
  // Route already runs the same upload.fields([image, video]) multer
  // middleware as createThreat — this just never read req.files before, so
  // there was no way to attach/replace an image after initial creation.
  try {
    const imageUrl = req.files?.image ? await uploadToSupabase('threats', req.files.image[0]) : undefined;
    const pdfUrl = req.files?.pdf ? await uploadToSupabase('threats', req.files.pdf[0]) : undefined;

    const setClauses = ["title = ?", "description = ?", "category_id = ?"];
    const params = [title, description || null, category_id];

    if (imageUrl) {
      setClauses.push("image = ?");
      params.push(imageUrl);
    }
    if (pdfUrl) {
      setClauses.push("pdf_url = ?", "content_type = ?");
      params.push(pdfUrl, "pdf");
    }
    params.push(id);

    const [result] = await db
      .promise()
      .query(`UPDATE tbl_threats SET ${setClauses.join(", ")} WHERE id = ?`, params);

    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Threat not found" });

    res.json({ message: "Threat berhasil diperbarui" });
  } catch (err) {
    console.error("Error updating threat:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ DELETE threat
exports.deleteThreat = async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db
      .promise()
      .query("DELETE FROM tbl_threats WHERE id = ?", [id]);

    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Threat not found" });

    res.json({ message: "Threat berhasil dihapus" });
  } catch (err) {
    console.error("Error deleting threat:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ✅ GET semua kategori
exports.getCategories = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query("SELECT id, name FROM tbl_categories ORDER BY name ASC");

    res.json(rows);
  } catch (err) {
    console.error("Error fetching categories:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};
