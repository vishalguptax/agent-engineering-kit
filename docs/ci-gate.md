# Run the gate in CI

**Why:** the checks on your computer help the agent, but they can be bypassed. `git commit --no-verify` skips the pre-commit hook, a fresh clone doesn't have it, and an agent can edit `.agent-kit/checks.conf`. CI is the place it can't reach.

**What you need:** the kit's **Pre-commit checks** part (and **Anti-cheat**, if you want it) installed, committed, and on your main branch.

## GitHub Actions

Save this as `.github/workflows/agent-gate.yml`, and change the marked step to install your project:

```yaml
name: Agent gate
on:
  pull_request:
    types: [opened, synchronize, reopened, labeled, unlabeled]
permissions:
  contents: read
jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # the gate compares with the base branch
      - run: npm ci # change this: install what your checks need
      - name: Gate
        env:
          BASE: origin/${{ github.base_ref }}
          ALLOW: ${{ contains(github.event.pull_request.labels.*.name, 'gate-change-ok') && '--allow-gate-changes' || '' }}
        run: |
          # Use the base branch's copy of the script, so a pull request can't change its own gate.
          git show "$BASE:.agent-kit/check.sh" > "$RUNNER_TEMP/check.sh"
          sh "$RUNNER_TEMP/check.sh" --base "$BASE" $ALLOW
```

**In a monorepo package:** add `working-directory: apps/web` to the Gate step, and read the script with `git show "$BASE:apps/web/.agent-kit/check.sh"`.

**Other CI systems:** fetch the full history, then run the last two lines with your base branch.

## Make it count

1. In your branch protection or ruleset for the main branch, make the **gate** job a required check.
2. Require a person's review for the gate's own files. In `CODEOWNERS`:
   ```text
   /.agent-kit/          @your-team
   /.github/workflows/   @your-team
   ```
   This matters: GitHub runs a pull request's own version of the workflow, so without it a pull request could remove the gate.

## What it checks

Everything since the branch left the base branch, whether or not it's committed:
- the commands in `checks.conf`, read **from the base branch**;
- files in `protected`, new suppressions, and skipped or deleted tests;
- changes to the gate's own files.

It fails if nothing was checked at all, so an empty `checks.conf` can't look like a pass.

## When you mean to change the gate

Editing `checks.conf`, updating the kit, or removing a line from `protected` fails with "gate file changed". Review the change, then add the `gate-change-ok` label. The new version takes effect once merged. Remove the label if more commits arrive, so they get reviewed too. Adding lines to `protected` is always fine.

## What it can't catch

A pull request can still change what a command *does*, such as the `test` script in `package.json` or the tests themselves. Protect important tests in `.agent-kit/protected`, and keep a person reviewing.
