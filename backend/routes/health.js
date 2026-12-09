const express = require('express');
const pool = require('../db');
const llm = require('../services/llm');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    console.error('[health] database check failed:', err.message);
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});

router.get('/providers', (req, res) => {
  res.json(llm.getProviderStatus());
});

module.exports = router;
