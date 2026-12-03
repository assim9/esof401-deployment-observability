// Prometheus metrics. Prometheus reads them from GET /metrics.
const client = require('prom-client');

const register = new client.Registry();

// Default Node.js process metrics: CPU, memory, event loop lag, ...
client.collectDefaultMetrics({ register });

// Counter: total number of HTTP requests, split by method, route and status code.
const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Histogram: how long each request took, in seconds.
// The buckets let Grafana calculate percentiles such as p95.
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2],
  registers: [register],
});

// Gauge: how many notes are stored right now (can go up and down).
const notesStored = new client.Gauge({
  name: 'notes_stored',
  help: 'Number of notes currently stored',
  registers: [register],
});

module.exports = { register, httpRequestsTotal, httpRequestDuration, notesStored };
