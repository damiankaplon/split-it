import path from 'node:path';
import {runClaude} from './claude-process.mjs';
import {
  checkOutLatestHeadInWorktree,
  isReadyForAgents,
  readPullRequest,
  removeWorktree,
  TOOLS_DIR,
} from './pull-request-checkout.mjs';

const INSTRUCTIONS_FILE = path.join(TOOLS_DIR, 'fixer-instructions.md');

const ALLOWED_TOOLS = [
  'Read',
  'Grep',
  'Glob',
  'Edit',
  'Write',
  'Bash(gh pr:*)',
  'Bash(git:*)',
  'Bash(./backend/gradlew:*)',
  'Bash(npm --prefix frontend:*)',
];

const worktreeName = (prNumber) => `fixer-pr-${prNumber}`;

function promptFor(prNumber, pullRequest, findings) {
  return [
    `Fix the supervisor's findings on pull request #${prNumber} "${pullRequest.title}".`,
    `Head branch to push to: ${pullRequest.headRefName}.`,
    'Supervisor comments, each preceded by its URL:',
    ...findings.map((finding) => `---\n${finding}`),
  ].join('\n');
}

export async function fixPullRequest(prNumber, findings) {
  const pullRequest = await readPullRequest(prNumber);
  if (!isReadyForAgents(pullRequest)) return;

  await removeWorktree(worktreeName(prNumber));
  const worktree = await checkOutLatestHeadInWorktree(prNumber, worktreeName(prNumber));
  try {
    await runClaude({
      cwd: worktree,
      logName: `fixer-pr-${prNumber}`,
      sessionArgs: [],
      instructionsFile: INSTRUCTIONS_FILE,
      allowedTools: ALLOWED_TOOLS,
      prompt: promptFor(prNumber, pullRequest, findings),
    });
  } finally {
    await removeWorktree(worktreeName(prNumber));
  }
}
