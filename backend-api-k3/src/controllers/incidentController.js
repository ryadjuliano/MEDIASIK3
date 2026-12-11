const db = require('../config/db');
const { toMysqlDatetime } = require('../utils/dateUtils');

const toIncidentSummary = (row) => ({
  id: row.id,
  type: row.type_incident,
  severity: row.severity_level,
  status: row.status,
  occurredAt: row.time_incident,
  reporterName: row.reporter_name,
  escalatedToDisnaker: !!row.escalated_to_disnaker,
});

const toIncidentDetailShape = (row) => ({
  ...toIncidentSummary(row),
  description: row.description,
  photoUri: row.image_loc,
  locationDetail: row.location_detail,
  bodyPartAffected: row.body_part_affected,
  firstAidAction: row.first_aid_action,
  location: row.lat != null ? { latitude: Number(row.lat), longitude: Number(row.lng) } : null,
});

// Fixed taxonomy for type_incident — served from the API so the mobile app's
// "Jenis Kejadian" dropdown doesn't hardcode this list locally.
const INCIDENT_CATEGORIES = [
  { value: 'work_accident', label: 'Kecelakaan Kerja' },
  { value: 'occupational_disease', label: 'Penyakit Akibat Kerja' },
  { value: 'near_miss', label: 'Near Miss' },
];

// GET /incidents/categories
exports.getIncidentCategories = async (req, res) => {
  res.json({ items: INCIDENT_CATEGORIES });
};

// A report is "in scope" for an hse user if its reporter is a welder
// assigned to one of that hse's companies — mirrors the same ownership
// model used for users/companies, so an HSE only ever manages incidents
// from welders under companies they registered.
const HSE_SCOPE_CLAUSE = 'u.company_id IN (SELECT id FROM tbl_companies WHERE hse_id = ?)';

const isIncidentInHseScope = async (reportId, hseId) => {
  const [rows] = await db.promise().query(
    `SELECT r.id FROM tbl_report r
     JOIN tbl_users u ON u.id = r.user_id
     WHERE r.id = ? AND ${HSE_SCOPE_CLAUSE}`,
    [reportId, hseId],
  );
  return rows.length > 0;
};

// GET /incidents?page= — Disnaker only sees reports HSE has escalated to
// them; hse only sees reports from welders under companies it registered;
// welder's own history and super_admin monitoring see everything, unfiltered.
exports.getIncidentHistory = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;
  const disnakerOnly = req.user.role === 'disnaker';
  const hseOnly = req.user.role === 'hse';

  try {
    const whereClause = disnakerOnly ? 'WHERE r.escalated_to_disnaker = true' : hseOnly ? `WHERE ${HSE_SCOPE_CLAUSE}` : '';
    const params = hseOnly ? [req.user.id, pageSize + 1, offset] : [pageSize + 1, offset];

    const [rows] = await db.promise().query(
      `SELECT r.*, u.name AS reporter_name FROM tbl_report r
       LEFT JOIN tbl_users u ON u.id = r.user_id
       ${whereClause}
       ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
      params,
    );

    const hasMore = rows.length > pageSize;
    res.json({ items: rows.slice(0, pageSize).map(toIncidentSummary), hasMore });
  } catch (err) {
    console.error('getIncidentHistory error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET /incidents/:id
exports.getIncidentDetail = async (req, res) => {
  try {
    if (req.user.role === 'hse' && !(await isIncidentInHseScope(req.params.id, req.user.id))) {
      return res.status(403).json({ message: 'Forbidden: bukan laporan welder Anda' });
    }

    const [rows] = await db.promise().query(
      `SELECT r.*, u.name AS reporter_name FROM tbl_report r
       LEFT JOIN tbl_users u ON u.id = r.user_id
       WHERE r.id = ?`,
      [req.params.id],
    );
    if (rows.length === 0) return res.status(404).json({ message: 'Incident not found' });

    const [timeline] = await db
      .promise()
      .query('SELECT label, created_at FROM tbl_report_timeline WHERE report_id = ? ORDER BY created_at ASC', [
        req.params.id,
      ]);

    res.json({
      ...toIncidentDetailShape(rows[0]),
      timeline: timeline.map((t) => ({ label: t.label, timestamp: t.created_at })),
    });
  } catch (err) {
    console.error('getIncidentDetail error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// POST /incidents { type, severity, description, locationDetail, bodyPartAffected, firstAidAction, photoUri, location, occurredAt }
exports.createIncident = async (req, res) => {
  const { type, severity, description, locationDetail, bodyPartAffected, firstAidAction, photoUri, location, occurredAt } =
    req.body;
  if (!type || !severity || !description || !occurredAt) {
    return res.status(400).json({ message: 'type, severity, description, occurredAt are required' });
  }

  try {
    const [result] = await db.promise().query(
      `INSERT INTO tbl_report
         (user_id, type_incident, location_detail, body_part_affected, severity_level, description, first_aid_action, lat, lng, image_loc, status, time_incident)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reported', ?) RETURNING id`,
      [
        req.user.id,
        type,
        locationDetail || null,
        bodyPartAffected || null,
        severity,
        description,
        firstAidAction || null,
        location?.latitude || null,
        location?.longitude || null,
        photoUri || null,
        toMysqlDatetime(occurredAt),
      ],
    );

    await db
      .promise()
      .query('INSERT INTO tbl_report_timeline (report_id, label) VALUES (?, ?)', [
        result.insertId,
        'Laporan diterima',
      ]);

    const [rows] = await db.promise().query('SELECT * FROM tbl_report WHERE id = ?', [result.insertId]);
    res.status(201).json(toIncidentDetailShape(rows[0]));
  } catch (err) {
    console.error('createIncident error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

const STATUS_LABELS = {
  reported: 'Laporan diterima',
  in_review: 'Sedang ditinjau',
  resolved: 'Laporan diselesaikan',
};

// PUT /incidents/:id/status { status: 'reported' | 'in_review' | 'resolved' } — admin-k3 only
exports.updateIncidentStatus = async (req, res) => {
  const { status } = req.body;
  if (!STATUS_LABELS[status]) return res.status(400).json({ message: 'Invalid status' });

  try {
    if (req.user.role === 'hse' && !(await isIncidentInHseScope(req.params.id, req.user.id))) {
      return res.status(403).json({ message: 'Forbidden: bukan laporan welder Anda' });
    }

    const [result] = await db
      .promise()
      .query('UPDATE tbl_report SET status = ?, updated_by = ? WHERE id = ?', [status, req.user.id, req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Incident not found' });

    await db
      .promise()
      .query('INSERT INTO tbl_report_timeline (report_id, label) VALUES (?, ?)', [
        req.params.id,
        STATUS_LABELS[status],
      ]);

    const [rows] = await db.promise().query('SELECT * FROM tbl_report WHERE id = ?', [req.params.id]);
    res.json(toIncidentDetailShape(rows[0]));
  } catch (err) {
    console.error('updateIncidentStatus error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PUT /incidents/:id/escalate — HSE (or super_admin) flags a report as
// followed-up-to-Disnaker; getIncidentHistory then surfaces it to Disnaker.
exports.escalateIncident = async (req, res) => {
  try {
    if (req.user.role === 'hse' && !(await isIncidentInHseScope(req.params.id, req.user.id))) {
      return res.status(403).json({ message: 'Forbidden: bukan laporan welder Anda' });
    }

    const [result] = await db
      .promise()
      .query('UPDATE tbl_report SET escalated_to_disnaker = true WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Incident not found' });

    await db
      .promise()
      .query('INSERT INTO tbl_report_timeline (report_id, label) VALUES (?, ?)', [
        req.params.id,
        'Ditindaklanjuti ke Disnaker',
      ]);

    const [rows] = await db.promise().query(
      `SELECT r.*, u.name AS reporter_name FROM tbl_report r
       LEFT JOIN tbl_users u ON u.id = r.user_id
       WHERE r.id = ?`,
      [req.params.id],
    );
    res.json(toIncidentDetailShape(rows[0]));
  } catch (err) {
    console.error('escalateIncident error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
