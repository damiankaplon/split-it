export const bash = (command) => `Bash(${command}:*)`;

export const READ_ONLY_TOOLS = ['Read', 'Grep', 'Glob', 'Skill'];

export const VERIFICATION_COMMANDS = [
  './backend/gradlew',
  './gradlew',
  'gradlew',
  'gradle',
  'npm --prefix frontend',
  'npm ci',
  'npm',
  'npx',
  'npm run',
  'npx prettier',
  'npx eslint',
].map(bash);

export const GIT_INSPECTION_COMMANDS = [
  'git fetch',
  'git checkout',
  'git diff',
  'git log',
  'git show',
  'git status',
  'git rev-parse',
  'git merge-base',
].map(bash);
