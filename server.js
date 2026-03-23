const express = require('express');
const config = require('./src/config');

function startServer() {
  const app = express();

  // Health check endpoint (Render pings this)
  app.get('/', (req, res) => {
    res.json({
      status: 'alive',
      service: 'gold-tracker-bot',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const PORT = config.port;
  app.listen(PORT, () => {
    console.log(`🌐 Express server running on port ${PORT}`);
  });

  // ─── Self-ping every 14 minutes to prevent Render spin-down ───────
  if (config.renderUrl) {
    const PING_INTERVAL = 14 * 60 * 1000; // 14 minutes

    setInterval(async () => {
      try {
        const res = await fetch(config.renderUrl);
        console.log(`🏓 Self-ping: ${res.status} at ${new Date().toLocaleTimeString()}`);
      } catch (err) {
        console.error('🏓 Self-ping failed:', err.message);
      }
    }, PING_INTERVAL);

    console.log(`🏓 Self-ping enabled: ${config.renderUrl} every 14 min`);
  } else {
    console.log('⚠️  RENDER_EXTERNAL_URL not set — self-ping disabled (local mode)');
  }

  return app;
}

module.exports = { startServer };
