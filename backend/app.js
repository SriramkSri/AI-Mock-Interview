const express = require('express');
const cors = require('cors');
const config = require('./config');
const catalog = require('./catalog');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '50kb' }));

app.use('/api', apiLimiter);

app.get('/api/meta', (req, res) => {
  res.json({
    roles: catalog.ROLES,
    languages: catalog.LANGUAGES,
    experienceLevels: catalog.EXPERIENCE_LEVELS.map(({ value, label }) => ({ value, label })),
    questionCounts: catalog.QUESTION_COUNTS,
  });
});
app.use('/api/health', require('./routes/health'));
app.use('/api/interviews', require('./routes/interviews'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
