const { rateLimit } = require('express-rate-limit');
const config = require('../config');

const limiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: message, code: 'RATE_LIMITED' }),
  });

// Applies to every /api request, per IP.
const apiLimiter = limiter(
  config.rateLimit.windowMs,
  config.rateLimit.max,
  'Too many requests from your network. Please wait a few minutes and try again.'
);

// Stricter limit for endpoints that call the AI, per IP.
const aiLimiter = limiter(
  config.rateLimit.aiWindowMs,
  config.rateLimit.aiMax,
  'You are going a bit fast. Please wait a minute before sending another answer.'
);

module.exports = { apiLimiter, aiLimiter };
