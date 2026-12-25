@AGENTS.md

# Working agreements for this project

## Commits and pull requests

Never credit Claude in anything pushed to GitHub:

- no Claude as author, committer, co-author or collaborator
- no `Co-Authored-By: Claude` line, no `Claude-Session` line, no "Generated with Claude Code" line
- no commit signing with Claude's key

The repository owner is the only author. Check `git config user.name` before the
first commit of a session, because cloud machines default to "Claude".

## Dependencies

Never install, upgrade or replace a package without the owner's approval first.
This includes `npm install <name>`, and `npx` for anything not already installed.

- Prefer the platform or a small file of our own over a new package.
- To propose one, say what it is for, who publishes it, its licence, and what we
  would do without it. Then wait for the answer.
- Only propose well-known packages from the official npm registry, with an active
  public repository and no known vulnerabilities. Check the exact spelling.
- `npm ci` is fine: it only restores what `package-lock.json` already approves.

## How to work

- Work through the phases in `docs/roadmap.md` in order, one at a time.
- Before starting the next step or phase, run `npm run check` and look at the
  result in a real browser. Fix every error first.
- After each step, explain the code in detail. Add a walkthrough for the phase
  to `docs/`.
- Frontend only. Do not build the backend, connect real applications or use real
  credentials until the owner says so.
- Label every simulated action as a demonstration. Never present one as real
  protection.
