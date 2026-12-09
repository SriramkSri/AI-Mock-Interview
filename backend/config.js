require('dotenv').config({ quiet: true });

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

module.exports = {
  port: int(process.env.PORT, 4000),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  trustProxy: process.env.TRUST_PROXY === 'true',
  // On unless explicitly turned off: delete interviews from earlier days.
  dailyCleanup: process.env.DAILY_CLEANUP !== 'false',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: int(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nodejs_practise',
  },
  rateLimit: {
    windowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: int(process.env.RATE_LIMIT_MAX, 300),
    aiWindowMs: int(process.env.AI_RATE_LIMIT_WINDOW_MS, 60 * 1000),
    aiMax: int(process.env.AI_RATE_LIMIT_MAX, 15),
  },
};
