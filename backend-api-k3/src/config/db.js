const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

// Supabase Postgres pool, behind a thin mysql2-compatible facade so the 18
// controllers (all written against mysql2's `db.promise().query(sql, params)`
// -> `[rows]` / `[{insertId, affectedRows}]` shape) didn't all need a
// line-by-line rewrite for the driver swap. What still needed rewriting per
// controller: `?` is auto-converted to `$1..$n` here, but INSERT statements
// that read `.insertId` need `RETURNING id` added by hand, and
// `ON DUPLICATE KEY UPDATE` has no auto-translation (rewritten to
// `ON CONFLICT ... DO UPDATE` at each of its 3 call sites).
// Session pooler (not the direct db.<ref>.supabase.co host): the direct host
// is IPv6-only, which fails outright on IPv4-only networks. The pooler works
// over IPv4 everywhere, at the cost of a pooler-specific username format.
const pool = new Pool({
  host: process.env.SUPABASE_DB_HOST,
  port: Number(process.env.SUPABASE_DB_PORT || 5432),
  user: process.env.SUPABASE_DB_USER,
  password: process.env.SUPABASE_DB_PASSWORD,
  database: process.env.SUPABASE_DB_NAME || 'postgres',
  ssl: { rejectUnauthorized: false },
  max: 10,
});

pool
  .query('SELECT 1')
  .then(() => console.log('✅ Connected to Supabase (Postgres) database'))
  .catch((err) => console.error('❌ Database connection failed:', err.message));

// mysql2 uses positional `?` placeholders and auto-expands a `?` bound to an
// array into `a, b, c` — the `WHERE id IN (?)` + `[ids]` idiom used across
// this codebase, where the SQL text already supplies the parens. pg has
// neither: it uses `$1, $2, ...` and has no array auto-expansion. This walks
// `?` occurrences in lockstep with `params` so both behaviors are reproduced
// without touching any call site.
//
// Deliberately does NOT wrap the expansion in its own `(...)` — the call
// site's SQL already has them (`IN (?)`), and adding a second pair turns
// `IN (($1, $2))` into a single-row composite-type comparison in Postgres
// ("operator does not exist: integer = record"), not a list membership test.
function convertQuery(sql, params) {
  let paramIndex = 0;
  const flatParams = [];
  const pgSql = sql.replace(/\?/g, () => {
    const value = params[paramIndex++];
    if (Array.isArray(value)) {
      if (value.length === 0) return 'NULL'; // empty IN (...) — matches "no rows match"
      return value
        .map((v) => {
          flatParams.push(v);
          return `$${flatParams.length}`;
        })
        .join(', ');
    }
    flatParams.push(value);
    return `$${flatParams.length}`;
  });
  return { pgSql, flatParams };
}

async function runQuery(sql, params = []) {
  const { pgSql, flatParams } = convertQuery(sql, params);
  const result = await pool.query(pgSql, flatParams);

  if (result.command === 'SELECT') {
    return [result.rows, result.fields];
  }

  // INSERT/UPDATE/DELETE: approximate mysql2's OkPacket so existing
  // `const [result] = await db.promise().query(...)` call sites can keep
  // reading `result.insertId` / `result.affectedRows` unchanged. insertId
  // only comes through for statements with `RETURNING id`.
  const okPacket = {
    insertId: result.rows[0]?.id,
    affectedRows: result.rowCount,
  };
  return [okPacket, undefined];
}

const db = {
  promise() {
    return { query: runQuery };
  },
  // Raw pool access for code that wants pg's native {rows, rowCount} shape
  // directly (used by newly-written code, e.g. Supabase Storage/Realtime wiring).
  pool,
};

module.exports = db;
