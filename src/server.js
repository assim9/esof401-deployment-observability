// Starts the HTTP server.
const { createApp } = require('./app');
const logger = require('./logger');

const port = Number(process.env.PORT || 3000);
const server = createApp().listen(port, () => {
  logger.info({ port }, 'notes-api started');
});

// Docker sends SIGTERM when it stops the container: close the server cleanly.
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  server.close(() => process.exit(0));
});
