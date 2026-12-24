# auto-cr: automated code review

Two separate processes work on every pull request. GitHub events reach them through a local listener.

```
GitHub ──gh webhook forward──▶ listener.mjs ─┬─ new code, or a comment that is not the supervisor's
                                              │     └▶ supervisor/  claude -p --resume <PR session>
                                              └─ a comment written by the supervisor
                                                    └▶ fixer/       claude -p (fresh), then torn down
```

| Folder | Contents |
| --- | --- |
| `listener.mjs` | Receives GitHub events and routes each to the supervisor or the fixer |
| `supervisor/` | The supervisor's instructions, tools and per-PR session handling |
| `fixer/` | The fixer's instructions and tools |
| `common/` | What both share: event routing and markers, per-PR queue, PR checkout, Java environment, running `claude` |

- **Supervisor** keeps one Claude Code session per PR for its whole life. It reviews and verifies, answers people, posts findings, and approves and squash-merges the PR when it judges it ready. It never edits code.
- **Fixer** starts on every supervisor comment that has findings, fixes them in a throwaway worktree, pushes to the PR branch and exits. Its push wakes the supervisor, which reviews the new head.

## Run it

Node and Java come from `.vfox.toml`. The listener gives the agents `JAVA_HOME` itself: your own `JAVA_HOME` if set, otherwise the project's `.vfox/sdks/java`. It refuses to start if neither exists, so a missing JDK shows up at startup rather than in the middle of a review.

```sh
vfox install
gh extension install cli/gh-webhook
node tools/auto-cr/listener.mjs
```

Needs `gh` signed in as a repo admin (webhook forwarding requires it) and `claude` signed in. Optional environment variables:

| Variable | Meaning |
| --- | --- |
| `PR_REVIEWER_PORT` | Listener port, default `8788`. `0` lets the system pick a free port; the chosen port is printed on startup and handed to the forwarder |
| `PR_REVIEWER_WEBHOOK_SECRET` | Shared secret; the listener checks `X-Hub-Signature-256` and passes the secret to the forwarder |
| `CLAUDE_BIN` | Path to the `claude` executable if it is not on `PATH` |

## Hidden markers

| Marker | Written by | Effect |
| --- | --- | --- |
| `<!-- pr-supervisor -->` | supervisor | The text goes to the fixer |
| `<!-- pr-supervisor:no-fix-needed -->` (with the line above) | supervisor | Clean verdicts, approvals, questions: nobody wakes |
| `<!-- pr-fixer -->` | fixer | Nobody wakes; the fixer's push wakes the supervisor |

Text without a marker wakes the supervisor.

## Approval and merge

When a head has no findings, verification passed and required checks are green, the supervisor runs `gh pr review --approve`, then `gh pr merge --squash --match-head-commit <sha>`. Pinning the commit means a push that lands after its review is never merged. Branch protection still applies; if GitHub refuses the merge, the supervisor posts the reason and stops.

GitHub does not let an account approve its own PR. If the supervisor runs as the same account that opens the PRs, the approval is refused and it merges without one, which only works if branch protection does not require a review. For real approvals run `gh` as a second account that is a collaborator on the repo.

The merge closes the PR, which wakes the supervisor once more to remove its worktree.

## Behaviour

- **Wakes the supervisor:** PR opened, reopened, pushed to, marked ready, closed; comments, reviews and inline comments without a marker.
- **Wakes the fixer:** supervisor-marked comments, reviews and inline comments that need fixing.
- **Never wakes either:** bot authors, authors who are not owner, member or collaborator (so a forged marker does nothing), draft PRs, PRs from forks.
- **One run at a time per PR and per process.** Events arriving mid-run are merged into one follow-up run.
- **Limits:** `--max-budget-usd 5` per run in `claude-process.mjs`; the supervisor asks a person to take over after 3 rounds of findings.
- **Tools:** headless runs cannot ask for approval, so each process gets an explicit allow-list in `agent-tools.mjs`. The supervisor can read, run git read commands and the verification commands, and use `gh pr` to comment, review and merge; it cannot edit or push. The fixer can edit, commit, push (never force) and comment; it cannot merge or approve. A command outside the list is refused and the agent reports it. A rule matches the start of a Bash command, so the instructions spell out each verification command; PowerShell has no rules and is disabled. Claude Code protects any file under a `.claude/` folder, so the fixer cannot change `.claude/` files in the PR (its worktree itself is outside `.claude/`, so everything else is editable).
- **Closed PR:** the supervisor's worktree is removed; its session stays resumable if the PR reopens.

State is git-ignored. The checkouts live in `.pr-reviewer/worktrees/`, deliberately outside `.claude/`. The rest lives in `.claude/pr-reviewer/`: `logs/` the full output of every run, `sessions/` markers that a PR's supervisor session exists.

## Tests

```sh
node --test "tools/auto-cr/**/*.test.mjs"
```
