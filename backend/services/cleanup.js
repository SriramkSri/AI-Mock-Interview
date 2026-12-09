// Daily fresh start: deletes interviews created before today (MySQL server's local date).
//
// Runs once when the server starts, then every hour, so the data is cleared even if the
// computer was off at midnight. An interview started less than GRACE_HOURS ago is kept, so
// someone answering questions just before midnight doesn't lose it; it goes in a later run.
// interview_questions rows are removed by ON DELETE CASCADE. Users left with no interviews
// are removed too.
const pool = require('../db');

const CHECK_EVERY_MS = 60 * 60 * 1000;
const GRACE_HOURS = 2;

async function deleteOldData(db = pool) {
  const [interviews] = await db.query(
    'DELETE FROM interviews WHERE created_at < CURDATE() AND created_at < NOW() - INTERVAL ? HOUR',
    [GRACE_HOURS]
  );
  const [users] = await db.query(
    'DELETE FROM users WHERE NOT EXISTS (SELECT 1 FROM interviews i WHERE i.user_id = users.id)'
  );
  return { interviews: interviews.affectedRows, users: users.affectedRows };
}

async function runOnce(logger) {
  try {
    const removed = await deleteOldData();
    if (removed.interviews || removed.users) {
      logger.log(`[cleanup] removed ${removed.interviews} old interview(s) and ${removed.users} user(s)`);
    }
  } catch (err) {
    // Usually MySQL is not running yet; the next hourly run tries again.
    logger.warn(`[cleanup] skipped: ${err.message}`);
  }
}

function startDailyCleanup(logger = console) {
  logger.log(`[cleanup] daily cleanup on: interviews from before today are deleted (checked every hour)`);
  runOnce(logger);
  const timer = setInterval(() => runOnce(logger), CHECK_EVERY_MS);
  timer.unref(); // don't keep the process alive just for this timer
  return timer;
}

module.exports = { startDailyCleanup, deleteOldData };
