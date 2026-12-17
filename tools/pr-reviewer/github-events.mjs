export const SUPERVISOR_MARKER = '<!-- pr-supervisor -->';
export const NO_FIX_NEEDED_MARKER = '<!-- pr-supervisor:no-fix-needed -->';
export const FIXER_MARKER = '<!-- pr-fixer -->';

export const TaskKind = Object.freeze({ SUPERVISE: 'supervise', FIX: 'fix' });

const PULL_REQUEST_ACTIONS_NEEDING_ATTENTION = new Set([
  'opened',
  'reopened',
  'synchronize',
  'ready_for_review',
  'closed',
]);

const ASSOCIATIONS_ALLOWED_TO_STEER_AGENTS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

function pullRequestEvent(payload) {
  if (!PULL_REQUEST_ACTIONS_NEEDING_ATTENTION.has(payload.action)) return null;
  return {
    prNumber: payload.pull_request.number,
    kind: TaskKind.SUPERVISE,
    item: `pull request ${payload.action}`,
  };
}

function authorOf(user, authorAssociation) {
  return { login: user.login, type: user.type, association: authorAssociation };
}

function writtenByTrustedHuman(author) {
  return author.type !== 'Bot' && ASSOCIATIONS_ALLOWED_TO_STEER_AGENTS.has(author.association);
}

function taskForWrittenText(prNumber, description, author, text, url) {
  if (!writtenByTrustedHuman(author)) return null;
  const body = text ?? '';
  if (body.includes(FIXER_MARKER)) return null;
  if (!body.includes(SUPERVISOR_MARKER)) {
    return { prNumber, kind: TaskKind.SUPERVISE, item: `${description} from ${author.login}` };
  }
  if (body.includes(NO_FIX_NEEDED_MARKER)) return null;
  return { prNumber, kind: TaskKind.FIX, item: `${url}\n${body}` };
}

function issueCommentEvent(payload) {
  if (payload.action !== 'created' || !payload.issue.pull_request) return null;
  const { comment } = payload;
  const author = authorOf(comment.user, comment.author_association);
  return taskForWrittenText(payload.issue.number, 'comment', author, comment.body, comment.html_url);
}

function reviewEvent(payload) {
  if (payload.action !== 'submitted') return null;
  const { review } = payload;
  const author = authorOf(review.user, review.author_association);
  return taskForWrittenText(
    payload.pull_request.number,
    `review (${review.state})`,
    author,
    review.body,
    review.html_url,
  );
}

function reviewCommentEvent(payload) {
  if (payload.action !== 'created') return null;
  const { comment } = payload;
  const author = authorOf(comment.user, comment.author_association);
  return taskForWrittenText(payload.pull_request.number, 'inline comment', author, comment.body, comment.html_url);
}

const interpreters = {
  pull_request: pullRequestEvent,
  issue_comment: issueCommentEvent,
  pull_request_review: reviewEvent,
  pull_request_review_comment: reviewCommentEvent,
};

export function toPullRequestTask(eventName, payload) {
  return interpreters[eventName]?.(payload) ?? null;
}
