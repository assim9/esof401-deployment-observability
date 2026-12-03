// Notes API - a small web API used to practise deployment and observability.
//
// Endpoints:
//   GET    /health       status of the application
//   GET    /metrics      Prometheus metrics
//   GET    /notes        list all notes
//   GET    /notes/:id    get one note
//   POST   /notes        create a note  { "title": "...", "body": "..." }
//   DELETE /notes/:id    delete a note
const express = require('express');
const logger = require('./logger');
const { register, httpRequestsTotal, httpRequestDuration, notesStored } = require('./metrics');

function createApp(options = {}) {
  // FAIL_RATE and SLOW_RATE simulate real problems (0 = never, 1 = always).
  // They let us produce error logs and slow requests on purpose for the demonstration.
  const failRate = Number(options.failRate ?? process.env.FAIL_RATE ?? 0);
  const slowRate = Number(options.slowRate ?? process.env.SLOW_RATE ?? 0);

  const app = express();
  app.use(express.json());

  // Notes are kept in memory. A real service would use a database.
  const notes = new Map();
  let nextId = 1;
  const startedAt = Date.now();

  // Middleware 1: measure every request and write one log line when it finishes.
  app.use((req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      // Use the route pattern (/notes/:id), not the real URL (/notes/42),
      // so the number of metric labels stays small.
      const route = req.route ? req.baseUrl + req.route.path : 'unknown';
      const labels = { method: req.method, route, status_code: res.statusCode };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(labels, seconds);

      if (route === '/metrics' || route === '/health') return; // too noisy to log
      const fields = { method: req.method, route, status: res.statusCode, duration_ms: Math.round(seconds * 1000) };
      if (res.statusCode >= 500) logger.error(fields, 'request failed');
      else if (res.statusCode >= 400) logger.warn(fields, 'client error');
      else logger.info(fields, 'request completed');
    });
    next();
  });

  // Middleware 2: simulated slow responses (adds 300-800 ms).
  app.use('/notes', (req, res, next) => {
    if (Math.random() < slowRate) {
      const delay = 300 + Math.floor(Math.random() * 500);
      logger.warn({ delay_ms: delay }, 'slow request simulated');
      return setTimeout(next, delay);
    }
    next();
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
      notes: notes.size,
    });
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });

  app.get('/notes', (req, res, next) => {
    if (Math.random() < failRate) {
      return next(new Error('simulated storage failure'));
    }
    res.json([...notes.values()]);
  });

  app.get('/notes/:id', (req, res) => {
    const note = notes.get(Number(req.params.id));
    if (!note) return res.status(404).json({ error: 'note not found' });
    res.json(note);
  });

  app.post('/notes', (req, res) => {
    const { title, body = '' } = req.body || {};
    if (typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ error: 'title is required' });
    }
    const note = { id: nextId++, title: title.trim(), body: String(body), createdAt: new Date().toISOString() };
    notes.set(note.id, note);
    notesStored.set(notes.size);
    res.status(201).json(note);
  });

  app.delete('/notes/:id', (req, res) => {
    if (!notes.delete(Number(req.params.id))) {
      return res.status(404).json({ error: 'note not found' });
    }
    notesStored.set(notes.size);
    res.status(204).end();
  });

  // Error handler: any error passed to next(err) ends up here.
  app.use((err, req, res, next) => {
    logger.error({ err: err.message }, 'unhandled error');
    res.status(500).json({ error: 'internal server error' });
  });

  return app;
}

module.exports = { createApp };
