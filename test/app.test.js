// Automated tests, run with "npm test" (Node's built-in test runner).
// The GitHub Actions pipeline runs these before it builds the Docker image.
process.env.LOG_LEVEL = 'silent';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');

let server;
let baseUrl;

before(async () => {
  server = createApp({ failRate: 0, slowRate: 0 }).listen(0); // port 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test('GET /health returns status ok', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.status, 'ok');
});

test('POST /notes creates a note and GET /notes/:id returns it', async () => {
  const created = await fetch(`${baseUrl}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'First note', body: 'hello' }),
  });
  assert.strictEqual(created.status, 201);
  const note = await created.json();

  const res = await fetch(`${baseUrl}/notes/${note.id}`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).title, 'First note');
});

test('POST /notes without a title returns 400', async () => {
  const res = await fetch(`${baseUrl}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: 'no title' }),
  });
  assert.strictEqual(res.status, 400);
});

test('DELETE /notes/:id removes the note', async () => {
  const created = await fetch(`${baseUrl}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'To delete' }),
  });
  const { id } = await created.json();
  assert.strictEqual((await fetch(`${baseUrl}/notes/${id}`, { method: 'DELETE' })).status, 204);
  assert.strictEqual((await fetch(`${baseUrl}/notes/${id}`)).status, 404);
});

test('GET /metrics exposes Prometheus metrics', async () => {
  const res = await fetch(`${baseUrl}/metrics`);
  assert.strictEqual(res.status, 200);
  const text = await res.text();
  assert.match(text, /http_requests_total/);
  assert.match(text, /http_request_duration_seconds/);
});
