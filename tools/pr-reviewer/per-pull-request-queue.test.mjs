import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PerPullRequestQueue} from './per-pull-request-queue.mjs';

function gatedHandler() {
  const calls = [];
  const gates = [];
  const handle = (prNumber, items) => {
    calls.push({ prNumber, items });
    return new Promise((release) => gates.push(release));
  };
  return { handle, calls, gates };
}

test('events arriving during a run are coalesced into one follow-up run', async () => {
  const { handle, calls, gates } = gatedHandler();
  const queue = new PerPullRequestQueue(handle);

  queue.enqueue(7, 'opened');
  queue.enqueue(7, 'pushed');
  queue.enqueue(7, 'comment');
  assert.deepEqual(calls, [{ prNumber: 7, items: ['opened'] }]);

  gates[0]();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls[1], { prNumber: 7, items: ['pushed', 'comment'] });

  gates[1]();
  await queue.whenIdle();
  assert.equal(calls.length, 2);
});

test('different pull requests run independently', () => {
  const { handle, calls } = gatedHandler();
  const queue = new PerPullRequestQueue(handle);

  queue.enqueue(7, 'opened');
  queue.enqueue(8, 'opened');

  assert.deepEqual(
    calls.map((call) => call.prNumber),
    [7, 8],
  );
});

test('a failing run does not block the next one', async () => {
  const calls = [];
  const queue = new PerPullRequestQueue(async (prNumber, items) => {
    calls.push(items);
    if (calls.length === 1) throw new Error('boom');
  });
  const originalError = console.error;
  console.error = () => {};

  queue.enqueue(7, 'first');
  queue.enqueue(7, 'second');
  await queue.whenIdle();
  console.error = originalError;

  assert.deepEqual(calls, [['first'], ['second']]);
});
