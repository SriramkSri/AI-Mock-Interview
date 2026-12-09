const config = require('./config');
const app = require('./app');
const llm = require('./services/llm');

const { startDailyCleanup } = require('./services/cleanup');

llm.getProviderStatus(); // logs the provider order at startup

// Set DAILY_CLEANUP=false in .env to keep interviews from earlier days.
if (config.dailyCleanup) startDailyCleanup();

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
