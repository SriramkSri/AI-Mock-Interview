const config = require('./config');
const app = require('./app');
const llm = require('./services/llm');

llm.getProviderStatus(); // logs the provider order at startup

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
