---
name: "learn"
description: "Turn a correction or a lasting instruction into one permanent rule or check, saved only after the user approves it. Use when the user corrects something that could happen again, says \"always\", \"never\", \"from now on\" or \"remember this\", or the same mistake happens twice. Not for a one-off correction or a change of mind."
---

# Learn — make a correction permanent

The lesson is what the user said when starting this skill; if they said nothing specific, use the corrections in this conversation.

## 1. Is it worth keeping?
Only if it could happen again and someone new to the project would need to know it. Skip it, without asking, when:
- it applies only to this task, or the user simply changed their mind;
- the code, a check, the docs or an existing rule already covers it;
- the user already said no to it in this session.

When the user asked you to save it, don't skip it silently: say what already covers it, or what you'd change.

## 2. Find the one best place
Identify what would have prevented the mistake, and put it in **exactly one place**, the most reliable one that works:
- **Can a check catch it?** If `.dayonekit/checks.conf` exists and a command (lint rule, test, script) could detect it, propose that check. Automation beats instructions, and a lesson worded "always" or "never" is usually one a check should enforce.
- **Is it a step in a workflow?** Propose the change to that skill's steps.
- **Is it about how this team works?** (Where plans go, the test policy, commit style, when to ask first.) It belongs in the **Workflow Preferences** section of the project instructions; create that section if it's missing.
- **Otherwise it's a rule.** Write **one specific, actionable line** for the project instructions (`AGENTS.md`, outside the kit's marked block):
  - ✅ "Use `apiClient` from `src/lib/api` for all HTTP calls; never call fetch directly."
  - ❌ "Write good API code."

If something similar already exists, sharpen it instead of adding a duplicate. Keep the instructions short; if you notice obsolete or redundant rules, suggest removing them.

## 3. Ask once
Finish the current task first. Then send **one message** with every lesson from it. For each, show the exact text, the file and section it goes in, and three choices: **Yes** · **Edit** · **No**.

- **Yes:** save exactly that text, there and nowhere else.
- **Edit:** change it as the user says and show it again.
- **No:** leave it, and don't suggest it again in this session.

Without a yes, change nothing: no answer, or a reply about something else, isn't one. An approval covers only the text you showed. If you can't ask, list the lessons in your report instead.
