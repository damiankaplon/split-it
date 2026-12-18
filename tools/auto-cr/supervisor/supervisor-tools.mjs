import {bash, GIT_INSPECTION_COMMANDS, READ_ONLY_TOOLS, VERIFICATION_COMMANDS} from '../common/agent-tools.mjs';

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
