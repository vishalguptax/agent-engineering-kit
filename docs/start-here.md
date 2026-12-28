# Start here

Find your situation. Each one says what to run, what to tell your agent, and what's left for you to do.

**First time?** Do [Your first 10 minutes](#your-first-10-minutes). **Know your way around?** Jump to your situation:

| I'm… | Go to |
|---|---|
| starting from nothing | [New project](#new-project) |
| adding a feature, a module or a fix | [Existing project](#existing-project) |
| in one repository with several apps or teams | [Monorepo and teams](#monorepo-and-teams) |
| working across several repositories | [Several repositories](#several-repositories) |
| ready to hand over a whole task | [How much to hand over](#how-much-to-hand-over) |
| making the checks impossible to skip | [Run the gate in CI](ci-gate.md) |

Not sure? Install the kit and describe what you want. For bigger tasks, the agent asks how you want to work before it starts.

## Your first 10 minutes

You need an AI coding tool such as Claude Code, Cursor or Codex.

1. **Install.** Open a terminal in your project's folder, run `npx dayonekit` (or, without Node.js, `curl -fsSL https://dayonekit.vishalg.in/install.sh | bash`, in PowerShell `irm https://dayonekit.vishalg.in/install.ps1 | iex`), and press Enter. It shows what it will add first, and you can undo it at any time.
2. **Restart your AI tool**, so that it reads the new files.
3. **Ask for something small,** in your own words:
   ```text
   Fix: the total on the cart page ignores the discount.
   ```
4. **Watch what's different.** The agent reads your code first, makes a small change, runs your tests, and ends with proof: the commands it ran and what they printed.
5. **Read the change** before you keep it. If something is wrong, say so. If the mistake could happen again, it offers to save the lesson as a rule. You can also say *"learn from this"*.

That's all you need. You don't have to learn commands: describe the task, and the agent picks the right skill.

| Word | Meaning |
|---|---|
| **Agent** | the AI that edits your code |
| **Skill** | a set of steps the agent follows, such as `feature` or `quick-fix` |
| **Check** | a command that passes or fails, such as your tests |
| **Plan** | a short file that says what will be built and how you'll know it works |
| **`AGENTS.md`** | the file where your project's rules live; agents read it first |

## By role

| You are… | Start with | You can ignore for now |
|---|---|---|
| **New to coding, or to AI tools** | [Your first 10 minutes](#your-first-10-minutes). Ask the agent *"explain this change to me"* after each task | everything else |
| **A developer** | `feature` for bigger work, `quick-fix` for small work | levels 4 and 5 |
| **A senior developer** | Fill in the conventions in `AGENTS.md`, and add the **Pre-commit checks** and **Anti-cheat** parts | |
| **A lead** | [Monorepo and teams](#monorepo-and-teams), then [Run the gate in CI](ci-gate.md), so the same rules hold for everyone | |

## Which agent does what

The agents are named after the job they do, not a job title. Your main agent writes the code and calls these when they help; you can also ask for one by name.

| If you're looking for | Use | What it does |
|---|---|---|
| Someone who knows the code | `code-explorer` | Maps how an area works before you change it |
| Architect | `code-architect` | Designs a change that spans several modules or adds an interface |
| QA engineer | `verifier` | Runs the real checks and tries the actual behavior |
| QA analyst | `test-analyzer` | Checks that the tests really prove the change |
| Security reviewer | `security-reviewer` | Looks for ways the change could be attacked or leak data |
| Senior reviewer | `silent-failure-hunter`, `code-simplifier` | Finds hidden errors; removes needless code |
| Frontend reviewer | `frontend-reviewer` | Checks UI changes (added for frontend projects) |
| Backend, senior or junior developer | your main agent | A title adds no knowledge. Your conventions in `AGENTS.md` do |

## New project

1. In an empty folder, run `git init`, then `npx dayonekit`.
2. Tell your agent: *"Start a new project: a booking page for my salon."*
3. It asks up to 3 questions (what comes first, which stack, where it runs). Then it builds a small app that runs, with one passing test.
4. Run `npx dayonekit` again and choose **Update**. If you installed the checks, it offers the commands your new project now has.

## Existing project

Paste the [install prompt](install-with-an-agent.md) into your agent. It reads the project first, so the setup fits it, and it never overwrites your files.

| You want | Tell your agent | What happens |
|---|---|---|
| A fix | *"Fix the date on the invoice"* | `quick-fix`: a small change, then proof that it works |
| A feature | *"Add CSV export"* | `feature`: questions, a plan you approve, then build, test and review |
| A new module | *"Add a billing module"* | `feature`, copying the structure of your existing modules |

**Left for you:** read the project section in `AGENTS.md`. If you ran `npx dayonekit` yourself, it holds only the stack and commands it could detect, so ask your agent: *"Use the setup-project skill."* It scans the project, suggests what to fill in and change, and saves only what you approve.

## Examples by language

The kit works with any language, because it runs your own commands. Setup suggests these when it sees that your project uses them. You can write any others in `.dayonekit/checks.conf`.

| Your project | Quick checks, under `[fast]` | Full checks, under `[gate]` |
|---|---|---|
| JavaScript, TypeScript | `lint: npm run lint` | `test: npm run test` |
| Python | `lint: uv run ruff check .` | `test: uv run pytest` |
| Go | `vet: go vet ./...` | `test: go test ./...` |
| Rust | `check: cargo check` | `test: cargo test` |
| Java, Kotlin | | `test: ./gradlew test` or `./mvnw -q test` |
| C#, .NET | | `test: dotnet test` |
| PHP, Ruby, Swift, Dart, others | write your own, e.g. `lint: composer lint` | e.g. `test: flutter test` |

Run them yourself at any time with `sh .dayonekit/check.sh`.

## Monorepo and teams

**Install once, at the root.** Setup lists the packages it finds and the commands for each one.

- **Checks per package.** Add the **Pre-commit checks** part, and `.dayonekit/checks.conf` gets a section for each package:
  ```text
  [gate apps/web]
  test: pnpm test

  [gate services/api]
  test: go test ./...
  ```
  A section runs inside its folder, and only when something there changed. If `apps/web` uses `packages/ui`, write `[gate apps/web packages/ui]` so that a change in either one tests the web app.
- **Instructions per package.** Run `npx dayonekit` inside a package. It adds a short `AGENTS.md` for that package, without a second copy of the rules.
- **Teams.** Everyone shares the root rules. Each team owns its package's `AGENTS.md` and its sections in `checks.conf`; use `CODEOWNERS` to ask for their review.
- **A package that needs its own rules** can have a separate install: choose **Install a separate kit here**. Some tools only read hooks from the root, so prefer one install.

**Left for you:** build tools such as Nx, Bazel or Gradle with many projects. Write their commands in `checks.conf` yourself, for example `test: npx nx affected -t test`.

## Several repositories

Install the kit in each one. Each repository keeps its own settings, so different stacks don't get in each other's way. To give them the same setup, use the same command in each:

```bash
npx dayonekit --target . --preset recommended --tools claude-code,cursor
```

For a change that spans repositories, make one plan per repository, and start with the one the others depend on.

## How much to hand over

People often describe AI coding in levels, from typing everything yourself to a "[software factory](https://dayonekit.vishalg.in/guides/ai-software-factory/)". The kit works at level 3 unless you choose otherwise.

| Level | You | The agent | With the kit |
|---|---|---|---|
| 0–1 | write the code | completes lines, does small tasks | the rules apply |
| 2 | work next to it | writes most of the code | `quick-fix` |
| **3 (default)** | approve the plan, review the result | plans, builds, tests, reviews | `feature` |
| 4 | approve the spec, review the proof | does everything in between | `factory` |
| 5, the black box | write the spec | builds it, and the checks decide if it merges | `factory`, only in folders you open |

Move up one piece of work at a time. A higher level isn't better; it only makes sense where your checks are good enough to replace your reading.

### Level 4: hand over the spec

1. Add the **factory** part (`npx dayonekit`, then **Customize…**).
2. Agree on a plan as usual. Every "Done When" item needs a check that can fail.
3. Say: *"Use the factory skill for plan 012, and open a pull request."*

It works on its own branch and doesn't ask questions on the way. It stops if the plan turns out wrong, if it fails 3 times at the same problem, or if it reaches something a person must decide, such as payments or deleting data. You get a pull request with evidence for every item.

### Level 5: the black box

Nobody has to read the code, so the checks are all you have. There's little independent evidence on how well this works, so start with something small where a mistake is cheap, like an internal tool. This setup is for GitHub.

1. [Run the gate in CI](ci-gate.md), and make it required. Leave out its `ALLOW` lines: an agent that can push can also add the label, so gate changes should need an admin here. Make sure `checks.conf` has commands for the folder you'll open, or for the whole project.
2. In your main branch's ruleset, require a pull request with **0** approvals, and turn on **Require review from Code Owners**. Allow auto-merge in the repository's settings.
3. In `CODEOWNERS`, give everything an owner, then open one folder by listing it without one. The last matching line wins:
   ```text
   *                        @your-team
   /tools/report/
   # A person always decides on these, also inside open folders:
   # (names are case-sensitive, so list both spellings)
   *auth*                   @your-team
   *Auth*                   @your-team
   *payment*                @your-team
   *Payment*                @your-team
   **/migrations/           @your-team
   package.json             @your-team
   *lock*                   @your-team
   /.dayonekit/             @your-team
   /.github/                @your-team
   ```
4. Run the agent with an account that can't bypass the ruleset.
5. **Test it before you trust it.** Open one pull request in the open folder and one outside it. Only the first may merge without you.

To close the folder again, delete its line.

**Running it unattended.** Use a container or a separate machine without production credentials, and set a limit:
- **Claude Code:** `claude -p "Use the factory skill for plan 012" --permission-mode dontAsk --max-budget-usd 10`. Allow the commands it needs in your settings. The limit is an estimate, so spending can go slightly over it.
- **Codex:** `codex exec --sandbox workspace-write "Use the factory skill for plan 012"`. Set a spending limit in your account.

Look at what was merged every week. If you had to undo something, close the folder and improve the checks first.
