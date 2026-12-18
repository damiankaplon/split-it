import {bash, GIT_INSPECTION_COMMANDS, READ_ONLY_TOOLS, VERIFICATION_COMMANDS} from '../common/agent-tools.mjs';

export const FIXER_TOOLS = [
  ...READ_ONLY_TOOLS,
  'Edit',
  'Write',
  ...GIT_INSPECTION_COMMANDS,
  ...VERIFICATION_COMMANDS,
  ...['git add', 'git commit', 'git rebase', 'git push', 'git restore', 'git stash', 'npm install'].map(bash),
  ...['gh pr view', 'gh pr diff', 'gh pr checks', 'gh pr comment'].map(bash),
];

export const FIXER_DENIED_TOOLS = ['git push --force', 'git push -f', 'git push --force-with-lease'].map(bash);
