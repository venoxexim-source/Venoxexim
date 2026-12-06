require('dotenv').config();
const { createApp } = require('./app');
const { connectDatabase } = require('./config/database');

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
    console.warn('[Security] WARNING: SESSION_SECRET is not set in environment variables.');
  }

  await connectDatabase();
  const app = createApp();

  const server = app.listen(PORT, () => {
    console.log(`[VENOX EXIM] Server listening on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
  });

  const gracefulShutdown = (signal) => {
    console.log(`[VENOX EXIM] ${signal} received. Closing HTTP server...`);
    server.close(() => {
      console.log('[VENOX EXIM] Server closed cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[VENOX EXIM] Failed to start server:', err);
  process.exit(1);
});
