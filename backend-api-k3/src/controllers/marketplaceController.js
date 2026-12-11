const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

const PAYMENT_WINDOW_MINUTES = 60;
const DUMMY_BANK_NAME = 'BCA Virtual Account (Dummy)';

// Deterministic dummy VA number derived from the order id — no real payment
// gateway exists yet, this is just enough to demo a "transfer" UI.
const vaNumberFor = (orderId) => `8808${String(orderId).padStart(10, '0')}`;

const toOrderSummary = (r) => ({
  id: r.id,
  createdAt: r.created_at,
  status: r.status,
  total: Number(r.total),
});

// GET /marketplace/products?search=&page=
exports.getProducts = async (req, res) => {
  const search = req.query.search ? `%${req.query.search}%` : null;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  try {
    const rows = await q(
      `SELECT id, name, price, image FROM tbl_products
       ${search ? 'WHERE name LIKE ?' : ''}
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...(search ? [search] : []), pageSize + 1, offset],
    );

    const hasMore = rows.length > pageSize;
    res.json({
      items: rows.slice(0, pageSize).map((r) => ({ id: r.id, name: r.name, price: Number(r.price), image: r.image })),
      hasMore,
    });
  } catch (err) {
    console.error('getProducts error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /marketplace/products/:id
exports.getProductDetail = async (req, res) => {
  try {
    const [row] = await q('SELECT * FROM tbl_products WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ message: 'Product not found' });

    res.json({
      id: row.id,
      name: row.name,
      description: row.description,
      price: Number(row.price),
      image: row.image,
      recommendedFor: row.recommended_for ? row.recommended_for.split(',').map((s) => s.trim()) : [],
      comparisonSpecs: row.comparison_specs || [],
    });
  } catch (err) {
    console.error('getProductDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /marketplace/orders?page=
exports.getOrderHistory = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  try {
    const rows = await q('SELECT * FROM tbl_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [
      req.user.id,
      pageSize + 1,
      offset,
    ]);

    const hasMore = rows.length > pageSize;
    res.json({
      items: rows.slice(0, pageSize).map(toOrderSummary),
      hasMore,
    });
  } catch (err) {
    console.error('getOrderHistory error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /marketplace/orders/:id — order detail incl. payment VA + line items,
// used by the mobile Payment screen.
exports.getOrderDetail = async (req, res) => {
  try {
    const [row] = await q('SELECT * FROM tbl_orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!row) return res.status(404).json({ message: 'Order not found' });

    const items = await q('SELECT product_id, name, price, qty FROM tbl_order_items WHERE order_id = ?', [row.id]);

    res.json({
      ...toOrderSummary(row),
      shippingAddress: row.shipping_address,
      paymentDueAt: row.payment_due_at,
      vaNumber: vaNumberFor(row.id),
      bankName: DUMMY_BANK_NAME,
      items: items.map((i) => ({ productId: i.product_id, name: i.name, price: Number(i.price), qty: i.qty })),
    });
  } catch (err) {
    console.error('getOrderDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /marketplace/checkout { items: [{productId, name, price, qty}], shippingAddress }
exports.checkout = async (req, res) => {
  const { items, shippingAddress } = req.body;
  if (!items?.length || !shippingAddress) {
    return res.status(400).json({ message: 'items and shippingAddress are required' });
  }

  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const paymentDueAt = new Date(Date.now() + PAYMENT_WINDOW_MINUTES * 60 * 1000);

  try {
    const [orderResult] = await db
      .promise()
      .query(
        'INSERT INTO tbl_orders (user_id, total, shipping_address, status, payment_due_at) VALUES (?, ?, ?, ?, ?) RETURNING id',
        [req.user.id, total, shippingAddress, 'pending_payment', paymentDueAt],
      );

    await Promise.all(
      items.map((item) =>
        db
          .promise()
          .query('INSERT INTO tbl_order_items (order_id, product_id, name, price, qty) VALUES (?, ?, ?, ?, ?)', [
            orderResult.insertId,
            item.productId,
            item.name,
            item.price,
            item.qty,
          ]),
      ),
    );

    res.status(201).json({
      id: orderResult.insertId,
      status: 'pending_payment',
      total,
      paymentDueAt,
      vaNumber: vaNumberFor(orderResult.insertId),
      bankName: DUMMY_BANK_NAME,
    });
  } catch (err) {
    console.error('checkout error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
