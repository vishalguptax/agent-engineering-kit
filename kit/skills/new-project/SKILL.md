---
name: new-project
description: Use first, before writing any file, when the user asks to start or build a new app, tool, service or library, or the folder is empty. Start a project from scratch - agree on the smallest useful version and the stack, then build a running skeleton with one passing test and working checks before any feature.
---

# New project — a running skeleton first

The project's instructions (`AGENTS.md`, `CLAUDE.md`), including **Workflow Preferences**, take priority over the steps below.

For a new package inside an existing repository, follow the same steps, but copy the stack, structure and tooling of its neighbours instead of asking about them.

## 1. Agree (no files yet)
Send one message with at most 3 questions, each with a **Recommended** option:
1. **What it does first:** the one thing the first version must do, and for whom. List what you'll leave out.
2. **Stack:** recommend the simplest one that fits what the user knows and where it will run. Offer at most 2 alternatives.
3. **Where it runs:** only if it changes the stack (web, phone, server, command line).

If it has a UI and nothing defines its design yet, propose a `DESIGN.md` in the same message (§7 of `.dayonekit/RULES.md`).

Skip anything the user already said. Wait for the answer.

## 2. Build the skeleton
1. Use the stack's official starter command, with current stable versions you have checked. Add nothing it doesn't need.
2. Make one real path work from end to end: a page that loads, an endpoint that answers, a command that prints.
3. Add one test for that path. Break the path to see the test fail, then restore it.
4. Set up the stack's usual linter and type-checker, if it has them.
5. Add a `.gitignore`, and a `.env.example` if there are settings. Never commit secrets.

## 3. Tell the agent about the project
1. Fill in the project section of `AGENTS.md`: what it does, stack, commands, key folders. Use only commands you have run.
2. If `.dayonekit/check.sh` exists, put the lint and type-check commands under `[fast]` and the test and build commands under `[gate]` in `.dayonekit/checks.conf`, then run `sh .dayonekit/check.sh`. It must say "checks passed", not "nothing was checked".
3. If it doesn't exist, say that the kit's **Pre-commit checks** can run these before each commit, and offer to add them.

## 4. Report
Show how to run it, the test result and the check result. Suggest the first feature and offer to start it with the **feature** skill. Don't commit unless asked.
