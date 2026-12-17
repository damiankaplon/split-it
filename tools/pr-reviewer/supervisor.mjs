import {existsSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {runClaude} from './claude-process.mjs';
import {
  checkOutLatestHeadInWorktree,
  isReadyForAgents,
  readPullRequest,
  removeWorktree,
  REPO_ROOT,
  STATE_DIR,
  TOOLS_DIR,
} from './pull-request-checkout.mjs';
import {sessionIdFor} from './session-id.mjs';

const STARTED_SESSIONS_DIR = path.join(STATE_DIR, 'sessions');
const INSTRUCTIONS_FILE = path.join(TOOLS_DIR, 'supervisor-instructions.md');

const ALLOWED_TOOLS = [
  'Read',
  'Grep',
  'Glob',
  'Bash(gh pr:*)',
  'Bash(gh api:*)',
  'Bash(git fetch:*)',
  'Bash(git checkout:*)',
  'Bash(git diff:*)',
  'Bash(git log:*)',
  'Bash(git show:*)',
  'Bash(git status:*)',
  'Bash(./backend/gradlew:*)',
  'Bash(npm --prefix frontend:*)',
];

const worktreeName = (prNumber) => `pr-${prNumber}`;
const startedSessionMarker = (prNumber) => path.join(STARTED_SESSIONS_DIR, `pr-${prNumber}`);

function promptFor(prNumber, pullRequest, happenings) {
  return [
    `Pull request #${prNumber} "${pullRequest.title}" needs your attention.`,
    `Head branch: ${pullRequest.headRefName}. Your working directory is a checkout of its current head.`,
    'What happened since your last run:',
    ...happenings.map((happening) => `- ${happening}`),
  ].join('\n');
}

export async function supervisePullRequest(prNumber, happenings) {
  const pullRequest = await readPullRequest(prNumber);
  if (pullRequest.state !== 'OPEN') {
    await removeWorktree(worktreeName(prNumber));
    return;
  }
  if (!isReadyForAgents(pullRequest)) return;

  const worktree = await checkOutLatestHeadInWorktree(prNumber, worktreeName(prNumber));
  const sessionId = sessionIdFor(REPO_ROOT, prNumber);
  const sessionAlreadyStarted = existsSync(startedSessionMarker(prNumber));

  await runClaude({
    cwd: worktree,
    logName: `supervisor-pr-${prNumber}`,
    sessionArgs: sessionAlreadyStarted ? ['--resume', sessionId] : ['--session-id', sessionId],
    instructionsFile: INSTRUCTIONS_FILE,
    allowedTools: ALLOWED_TOOLS,
    prompt: promptFor(prNumber, pullRequest, happenings),
  });

  if (!sessionAlreadyStarted) {
    await mkdir(STARTED_SESSIONS_DIR, { recursive: true });
    await writeFile(startedSessionMarker(prNumber), sessionId);
  }
}
