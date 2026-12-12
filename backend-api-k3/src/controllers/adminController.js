const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { chatIdFor, resolveChatId } = require('../utils/hseChat');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

// Accepts 08xxxxxxxxxx, 8xxxxxxxxxx, or 628xxxxxxxxxx and normalizes to
// E.164 (+62...) so it matches whatever the mobile app's phone-login sends
// (see utils/validators.js's normalizePhoneNumber on the mobile side).
const normalizePhone = (raw) => {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('0')) return `+62${digits.slice(1)}`;
  if (digits.startsWith('62')) return `+${digits}`;
  return `+62${digits}`;
};

// Applied whenever an admin (super_admin or hse) creates a user without
// specifying a password — matches the mobile app's phone+password login,
// which now always requires one.
const DEFAULT_PASSWORD = '123456';

// GET /admin/users
// hse only ever sees the welders assigned to companies it owns — never other
// HSEs' welders or non-welder accounts. super_admin sees everyone.
exports.getUsers = async (req, res) => {
  try {
    const baseSelect = `
      SELECT u.id, u.name, u.email, u.phone, u.role, u.account_status, u.created_at,
             u.company_id, c.name AS company_name
      FROM tbl_users u
      LEFT JOIN tbl_companies c ON c.id = u.company_id`;

    const rows =
      req.user.role === 'hse'
        ? await q(
            `${baseSelect} WHERE u.role = 'welder' AND u.company_id IN (SELECT id FROM tbl_companies WHERE hse_id = ?)
             ORDER BY u.created_at DESC`,
            [req.user.id],
          )
        : await q(`${baseSelect} ORDER BY u.created_at DESC`);

    res.json({
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        phone: r.phone,
        role: r.role,
        status: r.account_status,
        companyId: r.company_id,
        companyName: r.company_name,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('getUsers error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /admin/users { name, email, phone, password, role, status, companyId }
// hse: role is forced to 'welder' and companyId must be one of its own
// companies. super_admin: role/companyId are taken as posted (companyId is
// optional, and — if present — just has to reference a real company).
exports.createUser = async (req, res) => {
  const { name, email, phone, password, status } = req.body;
  let { role, companyId } = req.body;

  if (req.user.role === 'hse') {
    role = 'welder';
    if (!companyId) return res.status(400).json({ message: 'companyId is required' });

    const [owned] = await db
      .promise()
      .query('SELECT id FROM tbl_companies WHERE id = ? AND hse_id = ?', [companyId, req.user.id]);
    if (owned.length === 0) return res.status(400).json({ message: 'Perusahaan tidak valid' });
  } else if (companyId) {
    const [company] = await db.promise().query('SELECT id FROM tbl_companies WHERE id = ?', [companyId]);
    if (company.length === 0) return res.status(400).json({ message: 'Perusahaan tidak valid' });
  }

  if (!name || !phone || !role) {
    return res.status(400).json({ message: 'name, phone, and role are required' });
  }

  const normalizedPhone = normalizePhone(phone);

  try {
    const [existing] = await db.promise().query('SELECT id FROM tbl_users WHERE phone = ?', [normalizedPhone]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Nomor HP sudah terdaftar' });
    }

    const hashedPassword = await bcrypt.hash(password || DEFAULT_PASSWORD, 10);

    const [result] = await db.promise().query(
      `INSERT INTO tbl_users (name, email, phone, password, role, company_id, account_status, created_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1) RETURNING id`,
      [name, email || null, normalizedPhone, hashedPassword, role, companyId || null, status || 'active', new Date()],
    );

    res.status(201).json({
      id: result.insertId,
      name,
      email: email || null,
      phone: normalizedPhone,
      role,
      companyId: companyId || null,
      status: status || 'active',
    });
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /admin/users/:id { role, status, companyId }
// hse: may only update status/companyId (never role), and only for a welder
// whose current company already belongs to this hse.
exports.updateUser = async (req, res) => {
  const { status, companyId } = req.body;
  let { role } = req.body;

  if (req.user.role === 'hse') {
    role = undefined; // hse can never change roles

    const [[target]] = await db.promise().query(
      `SELECT u.id FROM tbl_users u
       JOIN tbl_companies c ON c.id = u.company_id
       WHERE u.id = ? AND u.role = 'welder' AND c.hse_id = ?`,
      [req.params.id, req.user.id],
    );
    if (!target) return res.status(403).json({ message: 'Forbidden: bukan welder milik Anda' });

    if (companyId) {
      const [owned] = await db
        .promise()
        .query('SELECT id FROM tbl_companies WHERE id = ? AND hse_id = ?', [companyId, req.user.id]);
      if (owned.length === 0) return res.status(400).json({ message: 'Perusahaan tidak valid' });
    }
  }

  if (!role && !status && !companyId) {
    return res.status(400).json({ message: 'role, status, or companyId is required' });
  }

  try {
    const fields = [];
    const values = [];
    if (role) {
      fields.push('role = ?');
      values.push(role);
    }
    if (status) {
      fields.push('account_status = ?');
      values.push(status);
    }
    if (companyId) {
      fields.push('company_id = ?');
      values.push(companyId);
    }
    await db.promise().query(`UPDATE tbl_users SET ${fields.join(', ')} WHERE id = ?`, [...values, req.params.id]);

    const [row] = await q(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.account_status, u.company_id, c.name AS company_name
       FROM tbl_users u LEFT JOIN tbl_companies c ON c.id = u.company_id WHERE u.id = ?`,
      [req.params.id],
    );
    res.json({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      status: row.account_status,
      companyId: row.company_id,
      companyName: row.company_name,
    });
  } catch (err) {
    console.error('updateUser error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/sos — all users' SOS cases (monitoring view, unlike the
// user-scoped /sos/active used by the mobile app's own SosHomeScreen)
exports.getAllSos = async (req, res) => {
  try {
    const rows = await q(
      `SELECT s.*, u.name AS user_name FROM tbl_sos s
       JOIN tbl_users u ON u.id = s.user_id
       ORDER BY s.created_at DESC LIMIT 100`,
    );
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        userName: r.user_name,
        status: r.status,
        note: r.note,
        emergencyType: r.emergency_type,
        location: { latitude: Number(r.lat), longitude: Number(r.lng) },
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('getAllSos error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /admin/sos/:id/resolve
exports.resolveSos = async (req, res) => {
  try {
    await db
      .promise()
      .query("UPDATE tbl_sos SET status = 'resolved', resolved_at = NOW() WHERE id = ?", [req.params.id]);
    await db
      .promise()
      .query('INSERT INTO tbl_sos_timeline (sos_id, label, icon) VALUES (?, ?, ?)', [
        req.params.id,
        'Kasus diselesaikan oleh tim HSE',
        'verified',
      ]);
    res.json({ message: 'SOS resolved' });
  } catch (err) {
    console.error('resolveSos error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/products
exports.getAllProducts = async (req, res) => {
  try {
    const rows = await q('SELECT * FROM tbl_products ORDER BY created_at DESC');
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        price: Number(r.price),
        image: r.image,
        recommendedFor: r.recommended_for ? r.recommended_for.split(',').map((s) => s.trim()) : [],
        comparisonSpecs: r.comparison_specs || [],
      })),
    });
  } catch (err) {
    console.error('getAllProducts error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /admin/products { name, description, price, image, recommendedFor, comparisonSpecs }
exports.createProduct = async (req, res) => {
  const { name, description, price, image, recommendedFor, comparisonSpecs } = req.body;
  if (!name || price == null) return res.status(400).json({ message: 'name and price are required' });

  try {
    const [result] = await db.promise().query(
      `INSERT INTO tbl_products (name, description, price, image, recommended_for, comparison_specs)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        name,
        description || null,
        price,
        image || null,
        Array.isArray(recommendedFor) ? recommendedFor.join(', ') : recommendedFor || null,
        JSON.stringify(comparisonSpecs || []),
      ],
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('createProduct error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /admin/products/:id { name, description, price, image, recommendedFor, comparisonSpecs }
exports.updateProduct = async (req, res) => {
  const { name, description, price, image, recommendedFor, comparisonSpecs } = req.body;

  try {
    await db.promise().query(
      `UPDATE tbl_products SET name = ?, description = ?, price = ?, image = ?, recommended_for = ?, comparison_specs = ?
       WHERE id = ?`,
      [
        name,
        description || null,
        price,
        image || null,
        Array.isArray(recommendedFor) ? recommendedFor.join(', ') : recommendedFor || null,
        JSON.stringify(comparisonSpecs || []),
        req.params.id,
      ],
    );
    res.json({ message: 'Product updated' });
  } catch (err) {
    console.error('updateProduct error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/orders — all users' orders (transaction monitoring)
exports.getAllOrders = async (req, res) => {
  try {
    const rows = await q(
      `SELECT o.*, u.name AS user_name FROM tbl_orders o
       JOIN tbl_users u ON u.id = o.user_id
       ORDER BY o.created_at DESC LIMIT 200`,
    );
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        userName: r.user_name,
        total: Number(r.total),
        status: r.status,
        paymentDueAt: r.payment_due_at,
        shippingAddress: r.shipping_address,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('getAllOrders error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /admin/orders/:id/status { status: 'pending_payment'|'paid'|'processing'|'shipped'|'completed'|'cancelled' }
exports.updateOrderStatus = async (req, res) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ message: 'status is required' });

  try {
    const [result] = await db.promise().query('UPDATE tbl_orders SET status = ? WHERE id = ?', [status, req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Order not found' });
    res.json({ message: 'Order status updated' });
  } catch (err) {
    console.error('updateOrderStatus error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/attendance?date=YYYY-MM-DD — all users' attendance for a given day (defaults today)
exports.getAllAttendance = async (req, res) => {
  const date = req.query.date || null;
  try {
    const rows = await q(
      `SELECT a.*, u.name AS user_name FROM tbl_attendance a
       JOIN tbl_users u ON u.id = a.user_id
       WHERE a.attendance_date = ${date ? '?' : 'CURRENT_DATE'}
       ORDER BY a.checkin_time DESC`,
      date ? [date] : [],
    );
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        userName: r.user_name,
        date: r.attendance_date,
        checkInTime: r.checkin_time,
        checkOutTime: r.checkout_time,
      })),
    });
  } catch (err) {
    console.error('getAllAttendance error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/notifications — aggregated recent activity (SOS, incident
// reports, attendance check-ins) for the header notification bell.
exports.getRecentActivity = async (req, res) => {
  try {
    const [sos, incidents, attendance] = await Promise.all([
      q(
        `SELECT s.id, s.status, s.emergency_type, s.note, s.created_at, u.name AS user_name
         FROM tbl_sos s JOIN tbl_users u ON u.id = s.user_id
         ORDER BY s.created_at DESC LIMIT 10`,
      ),
      q(
        `SELECT r.id, r.type_incident, r.status, r.created_at, u.name AS reporter_name
         FROM tbl_report r LEFT JOIN tbl_users u ON u.id = r.user_id
         ORDER BY r.created_at DESC LIMIT 10`,
      ),
      q(
        `SELECT a.id, a.checkin_time, a.attendance_date, u.name AS user_name
         FROM tbl_attendance a JOIN tbl_users u ON u.id = a.user_id
         WHERE a.checkin_time IS NOT NULL
         ORDER BY a.checkin_time DESC LIMIT 10`,
      ),
    ]);

    const items = [
      ...sos.map((r) => ({
        id: `sos-${r.id}`,
        type: 'sos',
        refId: r.id,
        title: `SOS dari ${r.user_name}`,
        subtitle: r.note || r.emergency_type || 'Butuh penanganan segera',
        status: r.status,
        createdAt: r.created_at,
      })),
      ...incidents.map((r) => ({
        id: `incident-${r.id}`,
        type: 'incident',
        refId: r.id,
        title: `Laporan insiden dari ${r.reporter_name || 'pengguna'}`,
        subtitle: r.type_incident,
        status: r.status,
        createdAt: r.created_at,
      })),
      ...attendance.map((r) => ({
        id: `attendance-${r.id}`,
        type: 'attendance',
        refId: r.id,
        title: `${r.user_name} check-in`,
        subtitle: r.attendance_date,
        status: null,
        createdAt: r.checkin_time,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({ items: items.slice(0, 20) });
  } catch (err) {
    console.error('getRecentActivity error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/chats — every HSE<->Welder chat thread, for super_admin monitoring.
exports.getAllChatThreads = async (req, res) => {
  try {
    const rows = await q(
      `SELECT w.id AS welder_id, w.name AS welder_name, h.id AS hse_id, h.name AS hse_name,
              lm.message_text AS last_message, lm.created_at AS last_message_at
       FROM tbl_conversations c
       JOIN tbl_conversation_members mw ON mw.conversation_id = c.id
       JOIN tbl_users w ON w.id = mw.user_id AND w.role = 'welder'
       JOIN tbl_conversation_members mh ON mh.conversation_id = c.id
       JOIN tbl_users h ON h.id = mh.user_id AND h.role IN ('hse', 'family')
       LEFT JOIN LATERAL (
         SELECT message_text, created_at FROM tbl_messages
         WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1
       ) lm ON true
       WHERE c.conversation_type = 'direct'
       ORDER BY lm.created_at DESC NULLS LAST`,
    );

    const items = rows.map((r) => ({
      chatId: chatIdFor(r.welder_id, r.hse_id),
      welderName: r.welder_name,
      hseName: r.hse_name,
      lastMessage: r.last_message || null,
      lastMessageAt: r.last_message_at || null,
    }));
    res.json({ items });
  } catch (err) {
    console.error('getAllChatThreads error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /admin/chats/:chatId/messages — full transcript for monitoring.
exports.getChatThreadMessages = async (req, res) => {
  try {
    const resolved = await resolveChatId(req.params.chatId);
    if (!resolved) return res.status(404).json({ message: 'Chat not found' });

    const [welder] = await q('SELECT name FROM tbl_users WHERE id = ?', [resolved.welderId]);
    const [hse] = await q('SELECT name FROM tbl_users WHERE id = ?', [resolved.hseId]);

    const rows = await q(
      `SELECT m.*, u.name AS sender_name FROM tbl_messages m
       JOIN tbl_users u ON u.id = m.sender_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC`,
      [resolved.conversationId],
    );

    const items = rows.map((m) => ({
      id: m.id,
      senderId: m.sender_id,
      senderName: m.sender_name,
      text: m.message_text,
      createdAt: m.created_at,
    }));

    res.json({ thread: { welderName: welder?.name, hseName: hse?.name }, items });
  } catch (err) {
    console.error('getChatThreadMessages error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
