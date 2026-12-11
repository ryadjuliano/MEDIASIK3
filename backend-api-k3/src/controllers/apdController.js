const db = require('../config/db');

const REQUIRED_ITEM_COUNT = 8; // welding_helmet, face_shield, gloves, fire_resistant_clothing,
// safety_shoes, respirator, ear_protection, welding_curtain — see mobile app's apdItems.js

// GET /apd/today
exports.getTodayApdChecklist = async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM tbl_apd_checklist WHERE user_id = ? AND checklist_date = CURRENT_DATE', [req.user.id]);

    if (rows.length === 0) return res.json({ items: {}, isComplete: false });
    res.json({ items: rows[0].items, isComplete: !!rows[0].is_complete });
  } catch (err) {
    console.error('getTodayApdChecklist error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /apd/checklist { items: { [itemId]: boolean } }
exports.submitApdChecklist = async (req, res) => {
  const { items } = req.body;
  if (!items || typeof items !== 'object') {
    return res.status(400).json({ message: 'items is required' });
  }

  const checkedCount = Object.values(items).filter(Boolean).length;
  const isComplete = checkedCount >= REQUIRED_ITEM_COUNT;

  try {
    await db.promise().query(
      `INSERT INTO tbl_apd_checklist (user_id, checklist_date, items, is_complete)
       VALUES (?, CURRENT_DATE, ?, ?)
       ON CONFLICT (user_id, checklist_date) DO UPDATE SET items = EXCLUDED.items, is_complete = EXCLUDED.is_complete`,
      [req.user.id, JSON.stringify(items), isComplete],
    );
    res.status(201).json({ items, isComplete });
  } catch (err) {
    console.error('submitApdChecklist error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
