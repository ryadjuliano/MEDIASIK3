// mysql2 rejects raw ISO-8601 strings (e.g. "2026-07-08T08:00:00.000Z") for
// DATETIME columns under strict SQL mode — every controller that stores a
// client-supplied timestamp needs to go through this first.
const toMysqlDatetime = (isoStringOrDate) => {
  const date = isoStringOrDate instanceof Date ? isoStringOrDate : new Date(isoStringOrDate);
  return date.toISOString().slice(0, 19).replace('T', ' ');
};

module.exports = { toMysqlDatetime };
