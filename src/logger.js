// Structured JSON logger.
// Every log line is one JSON object, so Loki can parse it and we can filter by "level".
const pino = require('pino');

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  // Write the level as a word ("info", "warn", "error") instead of a number (30, 40, 50).
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // These fields are added to every log line.
  // student_id makes my ID visible in the log tool, as the assignment asks.
  base: {
    service: 'notes-api',
    student: 'Asim Selim',
    student_id: process.env.STUDENT_ID || '20222022366',
  },
});

module.exports = logger;
