// One-time data migration: copies every row from the live MySQL database
// into the new Supabase Postgres schema (20260101000000_initial_schema.sql).
// Safe to re-run: each table is TRUNCATEd (CASCADE) before re-inserting, so
// re-running just re-syncs from MySQL rather than duplicating rows.
//
// Order matters — every table is inserted only after every table it
// references. tbl_users/tbl_companies have a circular FK, so tbl_users is
// inserted with company_id left null, then backfilled after tbl_companies exists.
//
// Usage: node scripts/migrate-mysql-to-supabase.js
require('dotenv').config();
const mysql = require('mysql2/promise');
const { Client } = require('pg');

const PG_CONFIG = {
  host: process.env.SUPABASE_DB_HOST,
  port: Number(process.env.SUPABASE_DB_PORT || 5432),
  user: process.env.SUPABASE_DB_USER,
  password: process.env.SUPABASE_DB_PASSWORD,
  database: process.env.SUPABASE_DB_NAME || 'postgres',
  ssl: { rejectUnauthorized: false },
};

// Boolean columns per table — MySQL tinyint(1) 0/1 needs an explicit cast to
// real Postgres boolean (the pg driver does not coerce numbers to booleans).
const BOOLEAN_COLUMNS = {
  tbl_threats: ['is_mandatory'],
  tbl_apd_checklist: ['is_complete'],
  tbl_report: ['escalated_to_disnaker'],
  tbl_quiz_options: ['is_correct'],
  tbl_quiz_results: ['passed'],
  tbl_notification_settings: [
    'sos_alerts',
    'briefing_reminders',
    'attendance_reminders',
    'chat_messages',
    'regulation_updates',
  ],
};

// jsonb columns — stringify explicitly so the pg driver sends valid JSON text
// rather than relying on implicit object->string coercion.
const JSON_COLUMNS = {
  tbl_apd_checklist: ['items'],
  tbl_products: ['comparison_specs'],
};

// Explicit column lists per table, in insertion order. tbl_users omits
// company_id here — it's backfilled in a separate pass below.
const TABLES = [
  { name: 'tbl_categories', columns: ['id', 'name', 'description'] },
  {
    name: 'tbl_users',
    columns: [
      'id', 'name', 'email', 'phone', 'role', 'account_status', 'firebase_uid',
      'avatar_url', 'password', 'status', 'created_at', 'updated_at',
    ],
  },
  { name: 'tbl_companies', columns: ['id', 'name', 'hse_id', 'created_at'] },
  {
    name: 'tbl_threats',
    columns: [
      'id', 'category_id', 'module', 'content_type', 'video_url', 'pdf_url',
      'read_time', 'is_mandatory', 'user_id', 'title', 'description', 'views',
      'image', 'video', 'created_at', 'updated_at',
    ],
  },
  {
    name: 'tbl_apd_checklist',
    columns: ['id', 'user_id', 'checklist_date', 'items', 'is_complete', 'created_at', 'updated_at'],
  },
  {
    name: 'tbl_attendance',
    columns: [
      'id', 'user_id', 'attendance_date', 'checkin_time', 'checkin_lat', 'checkin_lng',
      'checkin_accuracy', 'checkin_image', 'checkout_time', 'checkout_lat', 'checkout_lng',
      'checkout_accuracy', 'checkout_image', 'created_at',
    ],
  },
  {
    name: 'tbl_sos',
    columns: ['id', 'user_id', 'lat', 'lng', 'accuracy', 'note', 'emergency_type', 'status', 'created_at', 'resolved_at'],
  },
  { name: 'tbl_sos_timeline', columns: ['id', 'sos_id', 'label', 'icon', 'created_at'] },
  {
    name: 'tbl_report',
    columns: [
      'id', 'user_id', 'type_incident', 'location_detail', 'body_part_affected', 'severity_level',
      'description', 'first_aid_action', 'lat', 'lng', 'image_loc', 'status',
      'escalated_to_disnaker', 'time_incident', 'created_at', 'updated_by',
    ],
  },
  { name: 'tbl_report_timeline', columns: ['id', 'report_id', 'label', 'created_at'] },
  { name: 'tbl_content_reads', columns: ['id', 'content_id', 'user_id', 'read_at'] },
  { name: 'tbl_content_bookmarks', columns: ['id', 'content_id', 'user_id', 'created_at'] },
  { name: 'tbl_briefings', columns: ['id', 'title', 'content', 'audio_url', 'scheduled_at', 'ends_at', 'created_at'] },
  {
    name: 'tbl_briefing_acknowledgements',
    columns: ['id', 'briefing_id', 'user_id', 'acknowledged_at'],
  },
  {
    name: 'tbl_quizzes',
    columns: ['id', 'title', 'duration_seconds', 'prerequisite_id', 'audience', 'created_at'],
  },
  { name: 'tbl_quiz_questions', columns: ['id', 'quiz_id', 'question_text', 'order_index'] },
  { name: 'tbl_quiz_options', columns: ['id', 'question_id', 'option_text', 'is_correct'] },
  {
    name: 'tbl_quiz_results',
    columns: ['id', 'quiz_id', 'user_id', 'score', 'correct_count', 'total', 'passed', 'created_at'],
  },
  { name: 'tbl_conversations', columns: ['id', 'conversation_type', 'name', 'avatar', 'created_at'] },
  {
    name: 'tbl_conversation_members',
    columns: ['id', 'conversation_id', 'user_id', 'last_read_at'],
  },
  {
    name: 'tbl_messages',
    columns: ['id', 'conversation_id', 'sender_id', 'message_text', 'image_uri', 'lat', 'lng', 'created_at'],
  },
  {
    name: 'tbl_products',
    columns: ['id', 'name', 'description', 'price', 'image', 'recommended_for', 'comparison_specs', 'created_at'],
  },
  {
    name: 'tbl_orders',
    columns: ['id', 'user_id', 'total', 'shipping_address', 'status', 'payment_due_at', 'created_at'],
  },
  {
    name: 'tbl_order_items',
    columns: ['id', 'order_id', 'product_id', 'name', 'price', 'qty'],
  },
  {
    name: 'tbl_refresh_tokens',
    columns: ['id', 'user_id', 'token', 'expires_at', 'created_at'],
  },
  {
    name: 'tbl_notification_settings',
    columns: [
      'user_id', 'sos_alerts', 'briefing_reminders', 'attendance_reminders',
      'chat_messages', 'regulation_updates',
    ],
  },
  {
    name: 'tbl_device_tokens',
    columns: ['id', 'user_id', 'fcm_token', 'platform', 'created_at', 'updated_at'],
  },
];

function castValue(table, column, value) {
  if (value === undefined) return null;
  if (BOOLEAN_COLUMNS[table]?.includes(column)) return value === null ? null : Boolean(value);
  if (JSON_COLUMNS[table]?.includes(column)) return value === null ? null : JSON.stringify(value);
  return value;
}

async function migrateTable(mysqlConn, pgClient, table) {
  const [rows] = await mysqlConn.query(`SELECT * FROM \`${table.name}\``);

  if (rows.length === 0) {
    console.log(`${table.name}: 0 rows (skipped)`);
    return;
  }

  const placeholders = table.columns.map((_, i) => `$${i + 1}`).join(', ');
  const insertSql = `INSERT INTO ${table.name} (${table.columns.join(', ')}) VALUES (${placeholders})`;

  for (const row of rows) {
    const values = table.columns.map((col) => castValue(table.name, col, row[col]));
    await pgClient.query(insertSql, values);
  }

  // Tables with a serial PK need their sequence bumped past the highest
  // migrated id, otherwise the next app-driven insert collides with one of
  // these explicitly-inserted ids.
  if (table.columns.includes('id')) {
    await pgClient.query(
      `SELECT setval(pg_get_serial_sequence('${table.name}', 'id'), COALESCE((SELECT MAX(id) FROM ${table.name}), 1))`
    );
  }

  console.log(`${table.name}: ${rows.length} rows migrated`);
}

async function main() {
  const mysqlConn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  const pgClient = new Client(PG_CONFIG);
  await pgClient.connect();

  try {
    // Truncate every table in a single statement — truncating them one at a
    // time (even with CASCADE) wipes out tables already re-inserted earlier
    // in the loop, since e.g. tbl_companies CASCADEs into tbl_users via its
    // own inbound FK from tbl_users.company_id.
    const allTableNames = TABLES.map((t) => t.name).join(', ');
    await pgClient.query(`TRUNCATE TABLE ${allTableNames} RESTART IDENTITY CASCADE`);

    for (const table of TABLES) {
      await migrateTable(mysqlConn, pgClient, table);
    }

    // Backfill tbl_users.company_id now that tbl_companies is populated.
    const [users] = await mysqlConn.query('SELECT id, company_id FROM tbl_users WHERE company_id IS NOT NULL');
    for (const u of users) {
      await pgClient.query('UPDATE tbl_users SET company_id = $1 WHERE id = $2', [u.company_id, u.id]);
    }
    console.log(`tbl_users.company_id backfilled: ${users.length} rows`);

    console.log('\nMigration complete.');
  } finally {
    await mysqlConn.end();
    await pgClient.end();
  }
}

main().catch((err) => {
  console.error('MIGRATION FAILED:', err);
  process.exit(1);
});
