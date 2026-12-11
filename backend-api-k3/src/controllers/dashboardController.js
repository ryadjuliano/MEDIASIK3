const db = require('../config/db');

const q = (sql, params = []) => db.promise().query(sql, params).then(([rows]) => rows);

async function welderSummary(userId) {
  const [apdRow] = await q(
    'SELECT items, is_complete FROM tbl_apd_checklist WHERE user_id = ? AND checklist_date = CURRENT_DATE',
    [userId],
  );
  const checkedCount = apdRow ? Object.values(apdRow.items).filter(Boolean).length : 0;

  const [attendanceRow] = await q(
    'SELECT checkin_time, checkout_time FROM tbl_attendance WHERE user_id = ? AND attendance_date = CURRENT_DATE',
    [userId],
  );

  const [latestBriefing] = await q(
    'SELECT title, scheduled_at FROM tbl_briefings WHERE scheduled_at <= NOW() ORDER BY scheduled_at DESC LIMIT 1',
  );

  const [[{ total: educationTotal }]] = [
    await q("SELECT COUNT(*) AS total FROM tbl_threats WHERE module = 'education'"),
  ];
  const [[{ total: educationRead }]] = [
    await q(
      `SELECT COUNT(*) AS total FROM tbl_content_reads r
       JOIN tbl_threats t ON t.id = r.content_id
       WHERE r.user_id = ? AND t.module = 'education'`,
      [userId],
    ),
  ];

  const [[{ total: quizTotal }]] = [await q('SELECT COUNT(*) AS total FROM tbl_quizzes')];
  const [[{ total: quizDone }]] = [
    await q('SELECT COUNT(DISTINCT quiz_id) AS total FROM tbl_quiz_results WHERE user_id = ?', [userId]),
  ];

  return {
    apdStatus: { value: `${checkedCount}/8`, progress: checkedCount / 8 },
    todayAttendance: {
      value: !attendanceRow ? 'Belum Absen' : !attendanceRow.checkout_time ? 'Sedang Bekerja' : 'Selesai',
    },
    latestBriefing: latestBriefing ? { value: latestBriefing.title } : { value: 'Tidak ada' },
    educationProgress: { value: `${educationRead}/${educationTotal}`, progress: educationTotal ? educationRead / educationTotal : 0 },
    quizProgress: { value: `${quizDone}/${quizTotal}`, progress: quizTotal ? quizDone / quizTotal : 0 },
  };
}

async function hseSummary() {
  const [[{ total: activeSos }]] = [await q("SELECT COUNT(*) AS total FROM tbl_sos WHERE status != 'resolved'")];
  const [[{ total: attendanceToday }]] = [
    await q('SELECT COUNT(*) AS total FROM tbl_attendance WHERE attendance_date = CURRENT_DATE'),
  ];
  const [[{ total: openIncidents }]] = [
    await q("SELECT COUNT(*) AS total FROM tbl_report WHERE status = 'reported'"),
  ];
  const [[{ total: briefingCount }]] = [await q('SELECT COUNT(*) AS total FROM tbl_briefings')];
  const [[{ total: apdCompleteToday }]] = [
    await q('SELECT COUNT(*) AS total FROM tbl_apd_checklist WHERE checklist_date = CURRENT_DATE AND is_complete = true'),
  ];
  const [[{ total: userCount }]] = [await q("SELECT COUNT(*) AS total FROM tbl_users WHERE role = 'welder'")];

  return {
    activeSosCases: { value: activeSos },
    todayAttendance: { value: attendanceToday },
    incidentReports: { value: openIncidents },
    briefingStats: { value: briefingCount },
    apdComplianceRate: { value: userCount ? `${Math.round((apdCompleteToday / userCount) * 100)}%` : '0%' },
  };
}

async function familySummary() {
  const [[{ total: educationTotal }]] = [
    await q("SELECT COUNT(*) AS total FROM tbl_threats WHERE module = 'education'"),
  ];
  const [[{ total: quizTotal }]] = [
    await q("SELECT COUNT(*) AS total FROM tbl_quizzes WHERE audience IN ('all', 'family')"),
  ];

  return {
    educationalContent: { value: educationTotal },
    familyQuiz: { value: quizTotal },
    safetyReminder: { value: 'Pastikan keluarga Anda selalu memakai APD lengkap saat bekerja' },
  };
}

async function disnakerSummary() {
  const [[{ total: incidentTotal }]] = [await q('SELECT COUNT(*) AS total FROM tbl_report')];
  const [[{ total: regulationTotal }]] = [
    await q("SELECT COUNT(*) AS total FROM tbl_threats WHERE module = 'regulation'"),
  ];
  const [[{ total: userCount }]] = [await q("SELECT COUNT(*) AS total FROM tbl_users WHERE role = 'welder'")];
  const [[{ total: apdCompleteToday }]] = [
    await q('SELECT COUNT(*) AS total FROM tbl_apd_checklist WHERE checklist_date = CURRENT_DATE AND is_complete = true'),
  ];

  return {
    incidentStatistics: { value: incidentTotal },
    regulatoryUpdates: { value: regulationTotal },
    complianceReport: { value: userCount ? `${Math.round((apdCompleteToday / userCount) * 100)}%` : '0%' },
  };
}

async function superAdminSummary() {
  const [[{ total: userCount }]] = [await q('SELECT COUNT(*) AS total FROM tbl_users')];
  const [[{ total: activeSos }]] = [await q("SELECT COUNT(*) AS total FROM tbl_sos WHERE status != 'resolved'")];
  const [[{ total: attendanceToday }]] = [
    await q('SELECT COUNT(*) AS total FROM tbl_attendance WHERE attendance_date = CURRENT_DATE'),
  ];

  return {
    userStatistics: { value: userCount },
    sosMonitoring: { value: activeSos },
    attendanceMonitoring: { value: attendanceToday },
    systemHealth: { value: 'Sehat' },
  };
}

// GET /dashboard/summary — shape depends on req.user.role, keyed by the
// widget ids in the mobile app's constants/roles.js ROLE_DASHBOARD_WIDGETS.
exports.getDashboardSummary = async (req, res) => {
  try {
    switch (req.user.role) {
      case 'hse':
        return res.json(await hseSummary());
      case 'family':
        return res.json(await familySummary());
      case 'disnaker':
        return res.json(await disnakerSummary());
      case 'super_admin':
        return res.json(await superAdminSummary());
      case 'welder':
      default:
        return res.json(await welderSummary(req.user.id));
    }
  } catch (err) {
    console.error('getDashboardSummary error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
