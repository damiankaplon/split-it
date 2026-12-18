import {execFile, spawn} from 'node:child_process';
import {createHmac, timingSafeEqual} from 'node:crypto';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {fixPullRequest} from './fixer/fixer.mjs';
import {TaskKind, toPullRequestTask} from './common/github-events.mjs';
import {withJava} from './common/java-environment.mjs';
import {PerPullRequestQueue} from './common/per-pull-request-queue.mjs';
import {REPO_ROOT} from './common/pull-request-checkout.mjs';
import {supervisePullRequest} from './supervisor/supervisor.mjs';

const DEFAULT_PORT = 8788;
const MAX_BODY_BYTES = 10 * 1024 * 1024;
const FORWARDED_EVENTS = 'pull_request,pull_request_review,pull_request_review_comment,issue_comment';
const LOCAL_HOST_HEADER = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;

function hasValidSignature(rawBody, signatureHeader, secret) {
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
  const actual = Buffer.from(signatureHeader ?? '');
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        request.destroy();
        reject(new Error('body too large'));
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function reply(response, status, text) {
  response.writeHead(status, { 'content-type': 'text/plain' });
  response.end(text);
}

export function createListener({ onTask, webhookSecret }) {
  return createServer(async (request, response) => {
    const isLocalRequest = LOCAL_HOST_HEADER.test(request.headers.host ?? '') && !request.headers.origin;
    if (!isLocalRequest) return reply(response, 403, 'forbidden');
    if (request.method !== 'POST') return reply(response, 405, 'POST only');

    let rawBody;
    try {
      rawBody = await readBody(request);
    } catch {
      return reply(response, 413, 'body too large');
    }
    if (webhookSecret && !hasValidSignature(rawBody, request.headers['x-hub-signature-256'], webhookSecret)) {
      return reply(response, 401, 'bad signature');
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return reply(response, 400, 'invalid json');
    }

    const task = toPullRequestTask(request.headers['x-github-event'], payload);
    if (task) onTask(task);
    reply(response, 202, task ? 'accepted' : 'ignored');
  });
}

async function currentRepository() {
  const { stdout } = await promisify(execFile)('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  return stdout.trim();
}

const STARTUP_FAILURE_EXPLANATIONS = {
  ENOENT: (error) => `Could not run "${error.path}". Is it installed and on PATH in this terminal?`,
  EADDRINUSE: () => 'The port is already in use. Set PR_REVIEWER_PORT=0 to let the system pick a free one.',
};

function failStartup(error) {
  console.error((STARTUP_FAILURE_EXPLANATIONS[error.code] ?? ((e) => e.message))(error));
  process.exit(1);
}

function forwardGithubEvents(repository, port, webhookSecret) {
  const forwarder = spawn(
    'gh',
    [
      'webhook',
      'forward',
      `--repo=${repository}`,
      `--events=${FORWARDED_EVENTS}`,
      `--url=http://127.0.0.1:${port}`,
      ...(webhookSecret ? [`--secret=${webhookSecret}`] : []),
    ],
    { stdio: 'inherit' },
  );
  forwarder.on('error', (error) => failStartup(error));
  forwarder.on('exit', (code) => {
    console.error(`gh webhook forward exited with code ${code}`);
    process.exit(1);
  });
  process.on('exit', () => forwarder.kill());
}

async function main() {
  const requestedPort = Number(process.env.PR_REVIEWER_PORT ?? DEFAULT_PORT);
  const webhookSecret = process.env.PR_REVIEWER_WEBHOOK_SECRET;
  const queues = {
    [TaskKind.SUPERVISE]: new PerPullRequestQueue(supervisePullRequest),
    [TaskKind.FIX]: new PerPullRequestQueue(fixPullRequest),
  };

  const listener = createListener({
    webhookSecret,
    onTask: ({ prNumber, kind, item }) => {
      console.log(`${new Date().toISOString()} PR #${prNumber} ${kind}: ${item.split('\n')[0]}`);
      queues[kind].enqueue(prNumber, item);
    },
  });
  withJava(REPO_ROOT, process.env);
  const repository = await currentRepository();
  listener.on('error', failStartup);
  listener.listen(requestedPort, '127.0.0.1', () => {
    const { port } = listener.address();
    console.log(`PR reviewer listening on http://127.0.0.1:${port}`);
    forwardGithubEvents(repository, port, webhookSecret);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(failStartup);
}
