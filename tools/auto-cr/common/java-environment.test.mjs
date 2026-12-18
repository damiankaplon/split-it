import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {withJava} from './java-environment.mjs';

const emptyRepository = () => mkdtempSync(path.join(tmpdir(), 'pr-agents-'));

function repositoryWithVfoxJava() {
  const repository = emptyRepository();
  mkdirSync(path.join(repository, '.vfox', 'sdks', 'java'), { recursive: true });
  return repository;
}

test('an already set JAVA_HOME is kept and its bin comes first on the path', () => {
  const environment = withJava(emptyRepository(), { JAVA_HOME: '/jdk', PATH: '/usr/bin' });

  assert.equal(environment.JAVA_HOME, '/jdk');
  assert.equal(environment.PATH, `${path.join('/jdk', 'bin')}${path.delimiter}/usr/bin`);
});

test('without JAVA_HOME the project vfox java is used', () => {
  const repository = repositoryWithVfoxJava();

  const environment = withJava(repository, { PATH: '/usr/bin' });

  assert.equal(environment.JAVA_HOME, path.join(repository, '.vfox', 'sdks', 'java'));
});

test('the path variable keeps its own casing', () => {
  const environment = withJava(emptyRepository(), { JAVA_HOME: '/jdk', Path: 'C:\\Windows' });

  assert.match(environment.Path, /C:\\Windows$/);
  assert.equal(environment.PATH, undefined);
});

test('no java anywhere fails with a hint to run vfox install', () => {
  assert.throws(() => withJava(emptyRepository(), { PATH: '/usr/bin' }), /vfox install/);
});
