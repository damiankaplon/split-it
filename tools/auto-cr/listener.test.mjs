import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {after, before, test} from 'node:test';
import {TaskKind} from './common/github-events.mjs';
import {createListener} from './listener.mjs';

const SECRET = 'test-secret';
const received = [];
let server;
let baseUrl;

before(async () => {
  server = createListener({ webhookSecret: SECRET, onTask: (task) => received.push(task) });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const sign = (body) => `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`;

function post(body, headers = {}) {
  return fetch(baseUrl, { method: 'POST', body, headers: { 'x-github-event': 'pull_request', ...headers } });
}

test('signed pull request event is accepted and forwarded', async () => {
  const body = JSON.stringify({ action: 'opened', pull_request: { number: 11 } });

  const response = await post(body, { 'x-hub-signature-256': sign(body) });

  assert.equal(response.status, 202);
  assert.deepEqual(received.at(-1), { prNumber: 11, kind: TaskKind.SUPERVISE, item: 'pull request opened' });
});

test('event without a valid signature is rejected', async () => {
  const before = received.length;
  const body = JSON.stringify({ action: 'opened', pull_request: { number: 12 } });

  const response = await post(body, { 'x-hub-signature-256': 'sha256=deadbeef' });

  assert.equal(response.status, 401);
  assert.equal(received.length, before);
});

test('irrelevant signed event is acknowledged but not forwarded', async () => {
  const before = received.length;
  const body = JSON.stringify({ action: 'labeled', pull_request: { number: 13 } });

  const response = await post(body, { 'x-hub-signature-256': sign(body) });

  assert.equal(response.status, 202);
  assert.equal(await response.text(), 'ignored');
  assert.equal(received.length, before);
});

test('request from a web page is refused', async () => {
  const response = await post('{}', { origin: 'https://evil.example' });
  assert.equal(response.status, 403);
});

test('non-POST is refused', async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 405);
});
