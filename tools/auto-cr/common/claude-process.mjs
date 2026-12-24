import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {withJava} from './java-environment.mjs';
import {REPO_ROOT, STATE_DIR} from './pull-request-checkout.mjs';

const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude';
const MAX_BUDGET_USD_PER_RUN = '5';
const RUN_TIMEOUT_MS = 90 * 60 * 1000;
const LOGS_DIR = path.join(STATE_DIR, 'logs');
const TOOLS_WITHOUT_ALLOW_RULES = ['PowerShell'];

export async function runClaude({ cwd, logName, sessionArgs, instructionsFile, allowedTools, deniedTools = [], prompt }) {
  await mkdir(LOGS_DIR, { recursive: true });
  const log = createWriteStream(path.join(LOGS_DIR, `${logName}.log`), { flags: 'a' });
  log.write(`\n===== ${new Date().toISOString()} =====\n${prompt}\n-----\n`);

  const child = spawn(
    CLAUDE_BIN,
    [
      '-p',
      ...sessionArgs,
      '--append-system-prompt-file',
      instructionsFile,
      '--max-budget-usd',
      MAX_BUDGET_USD_PER_RUN,
      '--allowedTools',
      ...allowedTools,
      '--disallowedTools',
      ...TOOLS_WITHOUT_ALLOW_RULES,
      ...deniedTools,
    ],
    { cwd, env: withJava(REPO_ROOT, process.env), stdio: ['pipe', 'pipe', 'pipe'], timeout: RUN_TIMEOUT_MS },
  );
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  child.stdin.end(prompt);

  const exitCode = await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  log.end();
  if (exitCode !== 0) throw new Error(`claude exited with code ${exitCode}, see ${log.path}`);
}
