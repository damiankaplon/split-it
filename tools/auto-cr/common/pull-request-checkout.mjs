import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const execFileAsync = promisify(execFile);

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const STATE_DIR = path.join(REPO_ROOT, '.claude', 'pr-reviewer');
// Outside .claude/: Claude Code treats every file under a .claude/ folder as sensitive, which would stop the fixer from editing anything.
const WORKTREES_DIR = path.join(REPO_ROOT, '.pr-reviewer', 'worktrees');

const git = (args, options = {}) => execFileAsync('git', args, { cwd: REPO_ROOT, ...options });

export async function readPullRequest(prNumber) {
  const { stdout } = await execFileAsync(
    'gh',
    ['pr', 'view', String(prNumber), '--json', 'title,state,isDraft,isCrossRepository,headRefName'],
    { cwd: REPO_ROOT },
  );
  return JSON.parse(stdout);
}

export function isReadyForAgents(pullRequest) {
  return pullRequest.state === 'OPEN' && !pullRequest.isDraft && !pullRequest.isCrossRepository;
}

const localHeadRefOf = (prNumber) => `refs/pr-agents/pr-${prNumber}-head`;

export async function checkOutLatestHeadInWorktree(prNumber, worktreeName) {
  const headRef = localHeadRefOf(prNumber);
  await git(['fetch', 'origin', `+pull/${prNumber}/head:${headRef}`]);
  const worktree = path.join(WORKTREES_DIR, worktreeName);
  if (existsSync(worktree)) {
    await git(['checkout', '--detach', headRef], { cwd: worktree });
  } else {
    await mkdir(WORKTREES_DIR, { recursive: true });
    await git(['worktree', 'add', '--detach', worktree, headRef]);
  }
  return worktree;
}

export async function removeWorktree(worktreeName) {
  const worktree = path.join(WORKTREES_DIR, worktreeName);
  if (!existsSync(worktree)) return;
  await git(['-c', 'core.longpaths=true', 'worktree', 'remove', '--force', worktree]);
}
