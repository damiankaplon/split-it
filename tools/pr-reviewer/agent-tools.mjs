const bash = (command) => `Bash(${command}:*)`;

const READ_ONLY_TOOLS = ['Read', 'Grep', 'Glob', 'Skill'];

const VERIFICATION_COMMANDS = [
  './backend/gradlew',
  './gradlew',
  'npm --prefix frontend',
  'npm ci',
  'npm run',
  'npx prettier',
  'npx eslint',
].map(bash);

const GIT_INSPECTION_COMMANDS = [
  'git fetch',
  'git checkout',
  'git diff',
  'git log',
  'git show',
  'git status',
  'git rev-parse',
  'git merge-base',
].map(bash);

export const SUPERVISOR_TOOLS = [
  ...READ_ONLY_TOOLS,
  ...GIT_INSPECTION_COMMANDS,
  ...VERIFICATION_COMMANDS,
  ...[
    'gh pr view',
    'gh pr diff',
    'gh pr list',
    'gh pr checks',
    'gh pr comment',
    'gh pr review',
    'gh pr merge',
    'gh api',
  ].map(bash),
];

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
