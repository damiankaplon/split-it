import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sessionIdFor} from './session-id.mjs';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('session id is a valid uuid', () => {
  assert.match(sessionIdFor('/repo', 7), UUID_V4);
});

test('same pull request always gets the same session id', () => {
  assert.equal(sessionIdFor('/repo', 7), sessionIdFor('/repo', 7));
});

test('different pull requests or repositories get different session ids', () => {
  assert.notEqual(sessionIdFor('/repo', 7), sessionIdFor('/repo', 8));
  assert.notEqual(sessionIdFor('/repo', 7), sessionIdFor('/other', 7));
});
