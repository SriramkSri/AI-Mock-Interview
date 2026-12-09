const { AppError } = require('../errors');

function notFound(req, res) {
  res.status(404).json({ error: 'Not found.', code: 'NOT_FOUND' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.', code: 'BAD_REQUEST' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request is too large.', code: 'TOO_LARGE' });
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR' || err.code === 'ER_BAD_DB_ERROR') {
    console.error('[db]', err.code, err.message);
    return res.status(503).json({ error: 'Database is unavailable. Please try again shortly.', code: 'DB_DOWN' });
  }
  console.error('[unhandled]', err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.', code: 'INTERNAL' });
}

module.exports = { notFound, errorHandler };
