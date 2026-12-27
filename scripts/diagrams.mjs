// The flowcharts of /architecture/: boxes, arrows and runs as data, drawn as SVG. website/src/components/diagrams.js
// walks a light along the runs.

const W = 720;
const SIZE = { box: [150, 54], ask: [176, 92], you: [150, 54], out: [150, 54] };
const BLOB = "https://github.com/vishalguptax/dayonekit/blob/main/kit/";

/**
 * boxes: id: [kind, x, y, "line|line", what it does, source in kit/, extra?]. Kinds: box, ask (a yes/no question),
 * you (a person), out (an end). arrows: id: [points..., label?, "bad" when it goes back?, the label's place?].
 * runs: name: [[arrow, what happens]...]. An empty text keeps the last one.
 */
const DIAGRAMS = {
  harness: {
    height: 425,
    title: "The harness around the agent",
    boxes: {
      you: ["you", 360, 45, "You|say what you want", "You choose the goal and approve the plan. That part isn’t handed over."],
      guides: ["box", 100, 190, "Guides|rules, skills, plans", "What the agent reads before it acts, so it starts in the right direction.", "instructions/agents-block.md"],
      agent: ["box", 360, 190, "The agent|an AI model in your tool", "Good at writing code, but it can guess, forget and stop too early. The harness is everything around it.", undefined, { w: 178 }],
      checks: ["ask", 620, 190, "Do the|checks pass?", "Formatter, lint, types and tests: scripts, not opinions. They give the same answer every time.", "checks/check.sh", { w: 160 }],
      review: ["box", 620, 360, "Reviewers|fresh agents, then you", "For what a script can’t judge: is it clear, is it safe, is it the right change?", "agents"],
      result: ["you", 360, 360, "A working change|with proof", "Not only “done”, but which commands ran and what they said."],
      learn: ["box", 100, 360, "learn skill|fixes it for good", "Turns a mistake into a check, a step in a skill, or one line in AGENTS.md. It’s applied only after you agree.", "skills/learn/SKILL.md"],
    },
    arrows: {
      goal: [[360, 72], [360, 163]],
      guide: [[175, 190], [271, 190]],
      act: [[449, 190], [540, 190]],
      why: [[620, 144], [620, 112], [410, 112], [410, 163], "No: here’s why", "bad", [515, 112]],
      ok: [[620, 236], [620, 333], "Yes"],
      done: [[545, 360], [435, 360]],
      mistake: [[285, 360], [175, 360], "A mistake?", "bad"],
      better: [[100, 333], [100, 217], "New rule or check", [100, 275]],
    },
    runs: {
      "How it holds together": [
        ["goal", "You say what you want."],
        ["guide", "The guides tell the agent how your team works, before it writes anything."],
        ["act", "It writes code, and the checks look at the result."],
        ["why", "They fail, and the agent gets the reason. No person had to notice it."],
        ["act", "It fixes the cause."],
        ["ok", "The checks pass."],
        ["done", "Reviewers look at what scripts can’t judge."],
        ["mistake", "Did something still slip through? Don’t only correct it once."],
        ["better", "Turn it into a rule or a check, and it won’t happen again. That’s how the harness gets better."],
        ["guide", "The next task starts with that lesson."],
      ],
    },
  },

  fix: {
    height: 465,
    title: "Fixing a bug",
    boxes: {
      you: ["you", 95, 50, "You report|a bug", "What you did, what happened, and what you expected.", undefined, { w: 146 }],
      small: ["ask", 275, 50, "Small and|clear?", "Up to about six files, two modules at most, no new dependency and no open design question.", "skills/quick-fix/SKILL.md", { w: 150, h: 84 }],
      bigger: ["box", 95, 165, "feature skill|plan it first", "A bug that needs a design decision gets a plan, like a feature.", "skills/feature/SKILL.md", { w: 146 }],
      cause: ["box", 445, 50, "Finds the cause|not the symptom", "Reproduces it, reads the whole error, and tests one idea at a time.", "rules/RULES.md", { w: 146 }],
      test: ["box", 620, 50, "Writes a test|that shows the bug", "It has to fail first, or it proves nothing. Without a test setup: a command or a screen that shows the bug.", "skills/quick-fix/SKILL.md", { w: 146 }],
      fix: ["box", 620, 180, "Smallest fix|nothing unrelated", "Other problems it sees go in the report, not in the change.", "skills/quick-fix/SKILL.md", { w: 146 }],
      pass: ["ask", 445, 180, "Does that|test pass?", "The same test that failed a moment ago.", "skills/verify-change/SKILL.md", { w: 150 }],
      rest: ["ask", 445, 310, "Everything else|still works?", "A separate verifier agent runs all the checks and tries the behaviour for real.", "agents/verifier.md", { w: 150 }],
      report: ["you", 245, 310, "You get a report|cause, fix, proof", "And anything that couldn’t be checked.", "skills/quick-fix/SKILL.md", { w: 146 }],
      ship: ["box", 245, 420, "Commits|when you ask", "Not before.", "skills/ship-change/SKILL.md", { w: 146 }],
      merge: ["you", 445, 420, "Pull request|you merge", "The test stays, so the bug can’t come back unseen.", undefined, { w: 146 }],
      stuck: ["you", 620, 420, "It stops|and asks you", "With what it tried and what it learned. A clear stop is better than a fourth guess.", "skills/verify-change/SKILL.md", { w: 146 }],
    },
    arrows: {
      report1: [[168, 50], [200, 50]],
      big: [[275, 92], [275, 165], [168, 165], "No", [275, 128]],
      clear: [[350, 50], [372, 50]],
      seen: [[518, 50], [547, 50]],
      red: [[620, 77], [620, 153]],
      tryIt: [[547, 180], [520, 180]],
      wrong: [[445, 134], [445, 77], "No", "bad"],
      green: [[445, 226], [445, 264], "Yes"],
      broke: [[520, 310], [620, 310], [620, 207], "No", "bad", [575, 310]],
      whole: [[370, 310], [318, 310], "Yes"],
      give: [[245, 337], [245, 393]],
      ask: [[318, 420], [372, 420]],
      tired: [[693, 180], [709, 180], [709, 420], [693, 420], "After three tries", "bad", [652, 362]],
    },
    runs: {
      "A clear bug": [
        ["report1", "You report a bug."],
        ["clear", "It’s small, so the agent takes the short path."],
        ["seen", "It looks for the cause before it touches anything."],
        ["red", "It writes a test that fails because of the bug."],
        ["tryIt", "Then the smallest change that should fix it."],
        ["wrong", "Still failing: the idea was wrong. It goes back to the cause, not to more guesses."],
        ["seen", ""],
        ["red", ""],
        ["tryIt", ""],
        ["green", "The test passes. The bug is gone."],
        ["broke", "But something else broke. A fix that breaks other things isn’t a fix."],
        ["tryIt", ""],
        ["green", ""],
        ["whole", "Now everything passes."],
        ["give", "You get the cause, the fix and the proof."],
        ["ask", "The test stays in the project, so the bug can’t come back unseen."],
      ],
      "Bigger than it looks": [
        ["report1", "You report a bug."],
        ["big", "It needs a design decision. The agent says so and plans it with you, instead of patching."],
      ],
      "It can’t fix it": [
        ["report1", "You report a bug."],
        ["clear", ""],
        ["seen", ""],
        ["red", ""],
        ["tired", "Three tries failed. It stops and tells you what it learned, instead of guessing on."],
      ],
    },
  },

  project: {
    height: 350,
    title: "Starting a new project",
    boxes: {
      you: ["you", 95, 50, "You describe|an idea", "One or two sentences are enough.", "skills/new-project/SKILL.md", { w: 146 }],
      agree: ["you", 270, 50, "You answer|three questions", "At most: what it does first, which stack, where it runs. Each has a recommended answer.", "skills/new-project/SKILL.md", { w: 146 }],
      starter: ["box", 445, 50, "Uses the official|starter", "The stack’s own start command with current versions, and nothing extra.", "skills/new-project/SKILL.md", { w: 146 }],
      path: ["box", 620, 50, "Makes one real|path work", "A page that loads, or an endpoint that answers. Small, but complete.", "skills/new-project/SKILL.md", { w: 146 }],
      test: ["box", 620, 170, "Adds one test|for that path", "The first safety net, before there’s much to break.", "skills/new-project/SKILL.md", { w: 146 }],
      breaks: ["box", 445, 170, "Breaks it once|to see it fail", "A test that can’t fail is useless. Then it puts the code back.", "skills/new-project/SKILL.md", { w: 146 }],
      tools: ["box", 270, 170, "Adds lint, types|and .gitignore", "So the next change is checked from day one, and no secret gets committed.", "skills/new-project/SKILL.md", { w: 146 }],
      write: ["box", 95, 170, "Writes down the|real commands", "In AGENTS.md, only commands it has run. In checks.conf too, if you use the kit’s checks.", "skills/new-project/SKILL.md", { w: 146 }],
      pass: ["ask", 95, 295, "Do the|checks pass?", "The test, lint and types that now exist.", "skills/new-project/SKILL.md", { w: 150 }],
      report: ["you", 270, 295, "You run it|and see the proof", "How to start it, and the results.", "skills/new-project/SKILL.md", { w: 146 }],
      first: ["box", 445, 295, "Your first|feature", "Now the feature path below has something to build on.", "skills/feature/SKILL.md", { w: 146 }],
      next: ["out", 620, 295, "And the next,|the same way", "Every feature starts from a project that works.", undefined, { w: 146 }],
    },
    arrows: {
      p1: [[168, 50], [197, 50]],
      p2: [[343, 50], [372, 50]],
      p3: [[518, 50], [547, 50]],
      p4: [[620, 77], [620, 143]],
      p5: [[547, 170], [518, 170]],
      p6: [[372, 170], [343, 170]],
      p7: [[197, 170], [168, 170]],
      p8: [[95, 197], [95, 249]],
      wrong: [[20, 295], [7, 295], [7, 170], [22, 170], "No", "bad", [14, 232]],
      ok: [[170, 295], [197, 295], "", [0, 0]],
      p9: [[343, 295], [372, 295]],
      p10: [[518, 295], [547, 295]],
    },
    runs: {
      "From an idea": [
        ["p1", "You describe an idea."],
        ["p2", "The agent asks at most three questions, each with a recommended answer."],
        ["p3", "It starts from the official starter, not from memory."],
        ["p4", "One thing works, from end to end."],
        ["p5", "That one thing gets a test."],
        ["p6", "It breaks the code on purpose, to see that the test notices."],
        ["p7", "Lint and types come now, while there’s nothing to clean up."],
        ["p8", "It writes down the commands that worked, for the next session."],
        ["ok", "Everything passes."],
        ["p9", "You run it yourself."],
        ["p10", "Only now come features."],
      ],
      "A package in a big repository": [
        ["p1", "You ask for a new package in a repository that already exists."],
        ["p2", "It asks less: the stack and structure come from the packages next to it."],
        ["p3", "It copies how its neighbours are set up."],
        ["p4", ""],
        ["p5", "One path works and has a test."],
        ["p6", ""],
        ["p7", ""],
        ["p8", ""],
        ["ok", "It passes the checks of the whole repository."],
        ["p9", ""],
        ["p10", "Then you build on it."],
      ],
    },
  },

  change: {
    height: 672,
    title: "What checks the work, from your request to the merge",
    boxes: {
      you: ["you", 110, 80, "You ask|for a change", "In your own words, in any AI tool the kit is set up for."],
      plan: ["box", 350, 80, "The agent plans|by the kit’s rules", "The rules in AGENTS.md ask for a plan before anything bigger than a small fix.", "instructions/agents-block.md"],
      approve: ["ask", 590, 80, "Do you approve|the plan?", "Changing a plan is cheaper than changing code. Nothing is edited before your yes."],
      edit: ["box", 590, 235, "The agent|edits files", "Only what the plan needs. Private files such as .env are blocked in tools that support it."],
      format: ["box", 350, 235, "Format hook|tidies the file", "Your tool starts it after each edit. It runs the formatter your project already uses, such as Prettier or ruff.", "hooks/format.mjs"],
      quick: ["ask", 110, 235, "Do quick|checks pass?", "Lint and types on the edited file, after every edit, if you turned on continuous checks or strict mode. A pass prints nothing.", "hooks/sense.mjs", { optional: true }],
      done: ["box", 110, 390, "The agent says|it’s done", "It should have run the checks and looked at the result itself. The next step doesn’t take its word for it.", "skills/verify-change/SKILL.md"],
      gate: ["ask", 350, 390, "Stop-gate: do|all checks pass?", "A hook your tool runs when the agent wants to stop. While checks fail, it sends the agent back.", "hooks/stop-gate.mjs", { optional: true }],
      commit: ["box", 590, 390, "Commit", "By you, by the agent when you ask for it, or by a teammate without any AI."],
      pre: ["ask", 590, 520, "Do the commit|checks pass?", "The same script as a git hook, so it also covers changes no agent made.", "checks/check.sh", { optional: true }],
      pr: ["box", 350, 520, "Pull request", "Your tool’s own AI reviewer can read the kit’s REVIEW.md here.", "review/REVIEW.md"],
      ci: ["ask", 110, 520, "Does CI|pass?", "It uses the main branch’s settings, so a branch can’t loosen its own checks. You add this one yourself.", "checks/check.sh", { optional: true }],
      review: ["you", 110, 634, "A person|reviews it", "Checks find what breaks. Whether it’s the right change is still up to people."],
      merge: ["you", 350, 634, "You merge", "The kit never merges for you."],
    },
    arrows: {
      ask: [[185, 80], [275, 80]],
      propose: [[425, 80], [502, 80]],
      revise: [[590, 34], [590, 14], [350, 14], [350, 53], "Not yet", "bad"],
      go: [[590, 126], [590, 208], "Yes"],
      saved: [[515, 235], [425, 235]],
      formatted: [[275, 235], [198, 235]],
      quickFail: [[110, 189], [110, 160], [545, 160], [545, 208], "No: fix it", "bad", [300, 160]],
      quickPass: [[110, 281], [110, 363], "Yes"],
      stop: [[185, 390], [262, 390]],
      gateFail: [[350, 344], [350, 308], [590, 308], [590, 262], "No: keep working", "bad", [470, 308]],
      gatePass: [[438, 390], [515, 390], "Yes"],
      committing: [[590, 417], [590, 474]],
      preFail: [[678, 520], [706, 520], [706, 235], [665, 235], "No", "bad", [704, 380]],
      prePass: [[502, 520], [425, 520], "Yes"],
      push: [[275, 520], [198, 520]],
      ciFail: [[22, 520], [10, 520], [10, 160], [100, 160], "No", "bad", [14, 340]],
      ciPass: [[110, 566], [110, 607], "Yes"],
      reviewed: [[185, 634], [275, 634]],
    },
    runs: {
      "A check fails": [
        ["ask", "You ask for a change."],
        ["propose", "The agent has read the rules, so it plans before it codes."],
        ["go", "You approve the plan."],
        ["saved", "It edits a file. Your own formatter runs on it."],
        ["formatted", "The quick checks run on that file."],
        ["quickFail", "Lint fails. The agent gets only what failed, right away."],
        ["saved", "It fixes that."],
        ["formatted", ""],
        ["quickPass", "Now they pass."],
        ["stop", "It says it’s done, so the stop-gate runs every check."],
        ["gateFail", "A test fails. The agent can’t stop yet: the failure goes back to it."],
        ["saved", "It fixes the cause."],
        ["formatted", ""],
        ["quickPass", ""],
        ["stop", "It says it’s done again."],
        ["gatePass", "Everything passes."],
        ["committing", "The checks run once more before the commit."],
        ["prePass", ""],
        ["push", "And in CI, with the main branch’s settings."],
        ["ciPass", "CI passes."],
        ["reviewed", "A person reviews it, and you merge."],
      ],
      "Everything passes": [
        ["ask", "You ask for a change."],
        ["propose", "The agent plans first."],
        ["go", "You approve."],
        ["saved", "It edits, and the file is formatted."],
        ["formatted", "The quick checks run."],
        ["quickPass", "They pass. The agent hears nothing, so nothing distracts it."],
        ["stop", "It says it’s done. The stop-gate checks that."],
        ["gatePass", "True: every check passes."],
        ["committing", "The commit is checked."],
        ["prePass", ""],
        ["push", "CI checks the whole branch."],
        ["ciPass", ""],
        ["reviewed", "A person reviews it, and you merge."],
      ],
      "You change the plan": [
        ["ask", "You ask for a change."],
        ["propose", "The agent shows you its plan."],
        ["revise", "Not what you meant. You say so, and it plans again. No code to throw away."],
        ["propose", "Here is the new plan."],
        ["go", "You approve, and the work starts."],
      ],
    },
  },

  feature: {
    height: 575,
    title: "A feature, end to end",
    boxes: {
      you: ["you", 95, 50, "You describe|a feature", "A module, a screen, an API: anything bigger than a small fix.", "skills/feature/SKILL.md", { w: 146 }],
      learn: ["box", 270, 50, "Reads the project|stack, commands, style", "So the new code looks like yours and uses your real commands.", "skills/project-conventions/SKILL.md", { w: 146 }],
      explore: ["box", 445, 50, "Explorer agent|maps the code", "Finds how the existing code works and what to reuse. Skipped when the agent already knows that code.", "agents/code-explorer.md", { w: 146, optional: true }],
      answer: ["you", 620, 50, "You answer|its questions", "One at a time, until the important choices are made. It doesn’t guess.", "skills/feature/SKILL.md", { w: 146 }],
      design: ["box", 620, 170, "Architect agent|designs the change", "Which files, which interfaces, and the order to build in.", "agents/code-architect.md", { w: 146 }],
      plan: ["box", 445, 170, "Plan file|what “done” means", "Saved in .dayonekit/plans/. Every “done when” line is something that passes or fails.", "templates/plan-template.md", { w: 146 }],
      approve: ["ask", 262, 170, "You approve|the plan?", "No code before your yes.", "skills/feature/SKILL.md", { w: 150, h: 84 }],
      test: ["box", 95, 290, "Writes a test|that fails", "First it proves the test can catch the problem. Without a test setup, it agrees another check with you.", "skills/feature/SKILL.md", { w: 146 }],
      code: ["box", 270, 290, "Makes it pass|and tidies up", "The smallest change that works. After every edit, the hooks run.", "skills/feature/SKILL.md", { w: 146 }],
      more: ["ask", 445, 290, "Another|slice?", "The feature is built in small slices, and the code works after each one.", "skills/feature/SKILL.md", { w: 134, h: 84 }],
      verify: ["ask", 620, 290, "Do all|checks pass?", "A separate verifier agent runs your project’s commands and tries the feature for real. After three failed tries at the same problem, the agent stops and asks you.", "agents/verifier.md", { w: 146 }],
      simplify: ["box", 620, 415, "Simplifier agent|removes the excess", "Same behaviour, less code. Then it’s checked again.", "agents/code-simplifier.md", { w: 146 }],
      review: ["box", 445, 415, "Reviewer agents|with fresh eyes", "Tests, hidden errors, security, and the UI when it changed. They get the change and the plan, not the author’s excuses.", "agents", { w: 146 }],
      found: ["ask", 262, 415, "Real problems|found?", "Must-fix findings are fixed. The rest is reported to you.", "skills/feature/SKILL.md", { w: 150, h: 84 }],
      report: ["you", 95, 530, "You get a report|with the evidence", "What changed, the proof for each “done when” line, and what wasn’t checked.", "skills/feature/SKILL.md", { w: 146 }],
      ship: ["box", 270, 530, "Commits|when you ask", "Small commits and a clear pull request text. Never before you ask.", "skills/ship-change/SKILL.md", { w: 146 }],
      pr: ["box", 445, 530, "Pull request|checked once more", "Only if you ask for one. Then your CI, your tool’s reviewer if you use one, and a person look at it.", "review/REVIEW.md", { w: 146 }],
      merge: ["you", 620, 530, "You merge", "The kit never merges for you.", undefined, { w: 146 }],
    },
    arrows: {
      a1: [[168, 50], [197, 50]],
      a2: [[343, 50], [372, 50]],
      a3: [[518, 50], [547, 50]],
      a4: [[620, 77], [620, 143]],
      a5: [[547, 170], [518, 170]],
      a6: [[372, 170], [337, 170]],
      revise: [[262, 128], [262, 106], [445, 106], [445, 143], "Not yet", "bad"],
      go: [[187, 170], [95, 170], [95, 263], "Yes", [140, 170]],
      b1: [[168, 290], [197, 290]],
      b2: [[343, 290], [378, 290]],
      next: [[445, 332], [445, 354], [95, 354], [95, 317], "Yes: next slice", [270, 354]],
      built: [[512, 290], [547, 290], "No"],
      fail: [[620, 244], [620, 228], [270, 228], [270, 263], "No: fix the cause", "bad", [445, 228]],
      proven: [[620, 336], [620, 388], "Yes"],
      c1: [[547, 415], [518, 415]],
      c2: [[372, 415], [337, 415]],
      fix: [[262, 457], [262, 480], [708, 480], [708, 290], [693, 290], "Yes: fix, then check again", "bad", [445, 480]],
      clean: [[187, 415], [95, 415], [95, 503], "No", [140, 415]],
      d1: [[168, 530], [197, 530]],
      d2: [[343, 530], [372, 530]],
      d3: [[518, 530], [547, 530]],
    },
    runs: {
      "Start to finish": [
        ["a1", "You describe what you want, in your own words."],
        ["a2", "The agent finds your stack, your commands and your style."],
        ["a3", "A subagent maps the code that’s already there."],
        ["a4", "It asks what isn’t clear, and you decide."],
        ["a5", "Another subagent designs the change to fit your code."],
        ["a6", "The plan says exactly what “done” means."],
        ["go", "You approve it. Only now does it touch code."],
        ["b1", "First slice: a test that fails."],
        ["b2", "Then the code that makes it pass."],
        ["next", "The next slice, the same way."],
        ["b1", ""],
        ["b2", ""],
        ["built", "Every slice is built."],
        ["fail", "One check fails. It fixes the cause, and leaves the test alone."],
        ["b2", ""],
        ["built", ""],
        ["proven", "Now everything passes, and it has tried the feature for real."],
        ["c1", "A subagent removes what isn’t needed, and it’s checked again."],
        ["c2", "Reviewers look at the change without knowing the author’s reasons."],
        ["fix", "One finds a real problem. It’s fixed and checked again."],
        ["proven", ""],
        ["c1", ""],
        ["c2", ""],
        ["clean", "Nothing left to fix."],
        ["d1", "You get the report, with proof for each point."],
        ["d2", "You ask for a commit, and it makes one."],
        ["d3", "The pull request is checked again, and you merge."],
      ],
      "You change the plan": [
        ["a1", "You describe what you want."],
        ["a2", ""],
        ["a3", ""],
        ["a4", "It asks, and you answer."],
        ["a5", ""],
        ["a6", "You read the plan."],
        ["revise", "Not quite. You say what’s wrong, and it plans again."],
        ["a6", "The new plan fits."],
        ["go", "You approve, and building starts."],
      ],
    },
  },

  start: {
    height: 490,
    title: "How the agent picks a way of working",
    boxes: {
      session: ["box", 95, 40, "A session starts", "You open your AI tool in the project. Nothing of the kit is running."],
      rules: ["box", 95, 125, "It reads AGENTS.md|short rules, always on", "About 700 tokens in every session. Claude Code gets there through CLAUDE.md. Your own rules in the file come first.", "instructions/agents-block.md", { w: 160 }],
      kind: ["ask", 95, 235, "What kind|of task?", "The rules say which skill fits. A typo needs none: the agent just fixes it. You can also start a skill yourself.", "instructions/agents-block.md", { w: 160 }],
      fresh: ["box", 370, 135, "new-project skill|something that runs", "Before any other file. It checks its own result, then reports.", "skills/new-project/SKILL.md"],
      quick: ["box", 370, 235, "quick-fix skill|size it, fix it, prove it", "If the fix turns out bigger than a few files, it stops and says so.", "skills/quick-fix/SKILL.md"],
      kickoff: ["you", 278, 335, "kickoff skill|agree how", "One message before bigger work: what it understood, and up to three choices such as speed or extra checks. Your saved preferences answer the rest.", "skills/kickoff/SKILL.md", { w: 122 }],
      feature: ["box", 440, 335, "feature skill|plan, build, review", "Loaded only when it’s needed, so other tasks don’t pay for its text.", "skills/feature/SKILL.md", { w: 142 }],
      helpers: ["box", 440, 450, "Subagents|explore, design, review", "Each works in its own fresh context and returns a report. In a tool without subagents, the agent does it as a separate pass.", "agents", { w: 164 }],
      book: ["box", 95, 450, "RULES.md|one section at a time", "The full rulebook. It’s for looking things up, so it isn’t loaded in every session.", "rules/RULES.md"],
      verify: ["box", 620, 235, "verify-change skill|runs the real checks", "Runs your project’s own commands and tries the changed behaviour, not only the tests.", "skills/verify-change/SKILL.md"],
      report: ["you", 620, 60, "You get a report|with the evidence", "What changed, which commands ran and what they said, and what wasn’t checked."],
    },
    arrows: {
      read: [[95, 67], [95, 98]],
      size: [[95, 152], [95, 189]],
      empty: [[175, 235], [195, 235], [195, 135], [295, 135], "New project", [247, 135]],
      small: [[175, 235], [295, 235], "Small fix", [245, 235]],
      big: [[175, 235], [195, 235], [195, 335], [217, 335], "Feature", [195, 287]],
      agree: [[339, 335], [369, 335]],
      look: [[95, 423], [95, 394], [400, 394], [400, 362], "", [0, 0]],
      send: [[430, 362], [430, 423]],
      back: [[470, 423], [470, 362]],
      freshDone: [[445, 135], [575, 135], [575, 87]],
      quickDone: [[445, 235], [545, 235]],
      featureDone: [[511, 335], [620, 335], [620, 262]],
      tell: [[645, 208], [645, 87]],
    },
    runs: {
      "A feature": [
        ["read", "You open your tool. It reads AGENTS.md, as it always does."],
        ["size", "You ask for something. The rules make the agent size it first."],
        ["big", "It’s bigger than a small fix."],
        ["agree", "One message to agree how to work. If your preferences already decide it, it doesn’t ask."],
        ["look", "It opens one section of the rulebook when a step needs it."],
        ["send", "It sends subagents to explore, design and later review."],
        ["back", "Each comes back with findings only, so the main context stays clean."],
        ["featureDone", "When it’s built, it has to be proven."],
        ["tell", "You get what changed, the proof, and what wasn’t checked."],
      ],
      "A small fix": [
        ["read", "You open your tool. It reads AGENTS.md."],
        ["size", "You report a small bug."],
        ["small", "No plan to approve: it goes straight to the short path."],
        ["quickDone", "But it needs the same proof as a big change."],
        ["tell", "A few lines: the cause, the fix, the evidence."],
      ],
      "A new project": [
        ["read", "A folder with the kit in it, and nothing else."],
        ["size", "You describe an idea."],
        ["empty", "The agent builds a small version that runs, with one test."],
        ["freshDone", "You see it run before any feature is added."],
      ],
    },
  },

  gate: {
    height: 470,
    title: "Inside the stop-gate",
    boxes: {
      done: ["box", 95, 60, "The agent wants|to stop", "Your tool runs the kit’s hook at this moment. The agent doesn’t choose to run it.", "hooks/stop-gate.mjs"],
      changed: ["ask", 340, 60, "Anything new|since last time?", "Compares the working files with the last checked state. A question and answer costs nothing.", "hooks/stop-gate.mjs"],
      free: ["out", 610, 60, "It may stop", "The checks passed, or there was nothing new to check."],
      safe: ["box", 85, 190, "Protected files|unchanged?", "Files you listed in .dayonekit/protected, such as acceptance tests.", "checks/check.sh", { w: 142 }],
      honest: ["box", 262, 190, "No test skipped|or error hidden?", "Looks for skipped or deleted tests and new comments that silence an error, unless a line says it’s intended.", "checks/anti-cheat.sh", { w: 142 }],
      fast: ["box", 439, 190, "Quick checks|lint, types", "The [fast] commands from .dayonekit/checks.conf. You choose them.", "checks/check.sh", { w: 142 }],
      full: ["box", 616, 190, "Full checks|tests, build", "The [gate] commands from .dayonekit/checks.conf. In a monorepo, only for the parts that changed.", "checks/check.sh", { w: 142 }],
      pass: ["ask", 616, 315, "All good?", "One line when everything passes, so it hardly uses the agent’s context.", "checks/check.sh", { w: 150 }],
      count: ["ask", 340, 315, "Blocked three|times in a row?", "So it can never loop forever.", "hooks/stop-gate.mjs"],
      work: ["box", 95, 315, "It gets the failures|and keeps working", "At most 40 lines of output, so it sees the cause and not a wall of text.", "hooks/stop-gate.mjs", { w: 156 }],
      quit: ["you", 340, 430, "It lets go,|and says so", "The last message tells the agent to report the failure to you. Tools that can also show you a warning."],
    },
    arrows: {
      stop: [[170, 60], [252, 60]],
      nothing: [[428, 60], [535, 60], "No"],
      check: [[340, 106], [340, 135], [85, 135], [85, 163], "Yes", [212, 135]],
      s1: [[156, 190], [191, 190]],
      s2: [[333, 190], [368, 190]],
      s3: [[510, 190], [545, 190]],
      sum: [[616, 217], [616, 269]],
      good: [[691, 315], [712, 315], [712, 60], [685, 60], "Yes", [706, 250]],
      bad: [[541, 315], [428, 315], "No", "bad"],
      again: [[252, 315], [173, 315], "No", "bad"],
      retry: [[17, 315], [6, 315], [6, 60], [20, 60], "", "bad"],
      giveUp: [[340, 361], [340, 403], "Yes"],
    },
    runs: {
      "Fails, then passes": [
        ["stop", "The agent says it’s done."],
        ["check", "Files changed since the last check, so it isn’t taken at its word."],
        ["s1", "No protected file was touched."],
        ["s2", "No test was skipped, and no error was silenced."],
        ["s3", "Lint and types pass."],
        ["sum", "The tests run."],
        ["bad", "One fails."],
        ["again", "First time, so the agent isn’t allowed to stop."],
        ["retry", "It gets the failure, fixes the cause and tries to stop again."],
        ["stop", ""],
        ["check", "New changes, so everything is checked again."],
        ["s1", ""],
        ["s2", ""],
        ["s3", ""],
        ["sum", ""],
        ["good", "Everything passes. Now “done” means done."],
      ],
      "Nothing changed": [
        ["stop", "You asked a question and the agent answered it."],
        ["nothing", "No file changed, so no check runs and you don’t wait."],
      ],
      "It can’t fix it": [
        ["stop", "The agent tries to stop for the fourth time."],
        ["check", ""],
        ["s1", "The checks run again."],
        ["s2", ""],
        ["s3", ""],
        ["sum", ""],
        ["bad", "The same test still fails."],
        ["giveUp", "It was sent back three times already, so the gate lets go and says the checks still fail."],
      ],
    },
  },
};

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const round = (n) => +n.toFixed(1);

/** A line through the points with rounded corners. A closed one rounds its first corner too. */
function lineThrough(points, radius = 12, isClosed = false) {
  const corner = (before, [x, y], after) => {
    const toward = ([a, b]) => {
      const length = Math.hypot(a - x, b - y);
      const r = Math.min(radius, length / 2);
      return `${round(x + ((a - x) / length) * r)} ${round(y + ((b - y) / length) * r)}`;
    };
    return `${toward(before)}Q${x} ${y} ${toward(after)}`;
  };
  if (isClosed) return `M${points.map((point, i) => corner(points.at(i - 1), point, points[(i + 1) % points.length])).join("L")}Z`;
  const middle = points.slice(1, -1).map((point, i) => `L${corner(points[i], point, points[i + 2])}`);
  return `M${points[0].join(" ")}${middle.join("")}L${points.at(-1).join(" ")}`;
}

/** An arrow's points, label, whether it goes back, and where its label sits (a pair after the label, or its middle). */
function parseArrow(arrow) {
  const firstText = arrow.findIndex((part) => typeof part === "string");
  const points = firstText === -1 ? arrow : arrow.slice(0, firstText);
  const rest = firstText === -1 ? [] : arrow.slice(firstText);
  const [a, b] = points.length === 2 ? points : points.slice(1, 3);
  return { points, label: rest[0] ?? "", isBack: rest.includes("bad"), at: rest.find(Array.isArray) ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
}

const sizeOf = ([kind, , , , , , { w = SIZE[kind][0], h = SIZE[kind][1] } = {}]) => ({ w, h });

/** The box a point touches. */
function boxAt(boxes, [x, y]) {
  return Object.keys(boxes).find((id) => {
    const { w, h } = sizeOf(boxes[id]);
    return Math.abs(x - boxes[id][1]) <= w / 2 + 1 && Math.abs(y - boxes[id][2]) <= h / 2 + 1;
  });
}

function arrowSvg(name, id, arrow, boxes, i) {
  const { points, isBack } = parseArrow(arrow);
  return `<path class="arrow${isBack ? " back" : ""}" style="--i:${i}" data-arrow="${id}" data-from="${boxAt(boxes, points[0])}" data-to="${boxAt(boxes, points.at(-1)) ?? ""}" pathLength="1" d="${lineThrough(points)}" marker-end="url(#${name}-${isBack ? "back" : "tip"})"/>`;
}

function tagSvg(arrow) {
  const { label, isBack, at: [x, y] } = parseArrow(arrow);
  if (!label) return "";
  const width = label.length * 7 + 12;
  const middle = Math.min(W - width / 2, Math.max(width / 2, x));
  return `<g class="tag${isBack ? " back" : ""}"><rect x="${middle - width / 2}" y="${y - 10}" width="${width}" height="20" rx="10"/><text x="${middle}" y="${y + 4.5}">${label}</text></g>`;
}

function boxSvg(id, box, i) {
  const [kind, x, y, text, about, source, { optional = false } = {}] = box;
  const { w, h } = sizeOf(box);
  const lines = text.split("|");
  // A second line that starts in lower case after a name is a note about it.
  const hasNote = kind !== "ask" && lines.length === 2 && !/^edits/.test(lines[1]) && /(skill|\.md|[Aa]gents?|checks|project|file|Guides|Reviewers|Subagents)$/.test(lines[0]);
  const shape = kind === "ask" ? `<path d="${lineThrough([[x - w / 2, y], [x, y - h / 2], [x + w / 2, y], [x, y + h / 2]], 8, true)}"/>` : `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${kind === "you" ? h / 2 : 11}"/>`;
  const words = lines.map((line, n) => `<text x="${x}" y="${y + 4.5 + (n - (lines.length - 1) / 2) * 17}"${hasNote && n === 1 ? ' class="note"' : ""}>${escape(line)}</text>`).join("");
  return `<g class="node ${kind}${optional ? " optional" : ""}" style="--i:${i}" data-box="${id}" data-about="${escape(about)}"${source ? ` data-source="${BLOB}${source}"` : ""} data-badge="${kind === "ask" ? `${x + w / 4 + 6} ${y - h / 4 - 6}` : ""}" role="button" tabindex="0" aria-label="${escape(lines.join(" "))}">${shape}${words}</g>`;
}

export const diagramNames = Object.keys(DIAGRAMS);

/** Every arrow of a diagram with the boxes at its ends, and its runs, for the tests. */
export function diagramParts(name) {
  const { boxes, arrows, runs } = DIAGRAMS[name];
  const ends = Object.fromEntries(Object.entries(arrows).map(([id, arrow]) => [id, [parseArrow(arrow).points[0], parseArrow(arrow).points.at(-1)].map((point) => boxAt(boxes, point))]));
  return { ends, runs, sources: Object.values(boxes).flatMap((box) => (box[5] ? [`kit/${box[5]}`] : [])) };
}

export function diagram(name) {
  const { height, title, boxes, arrows, runs } = DIAGRAMS[name];
  const tip = (id) => `<marker id="${name}-${id}" class="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1L7 4L1 7Z"/></marker>`;
  const isAsk = (id) => boxes[id]?.[0] === "ask";
  // The answer a check gives when the light arrives at it: yes, no, or nothing for a plain question.
  const answer = (steps, i) => {
    const next = steps[i + 1] && parseArrow(arrows[steps[i + 1][0]]);
    if (!next || !isAsk(boxAt(boxes, next.points[0])) || !/pass|good|plan|problems|works/.test(boxes[boxAt(boxes, next.points[0])][3])) return "";
    return next.isBack ? "no" : "yes";
  };
  const data = Object.entries(runs).map(([label, steps]) => ({ label, steps: steps.map(([arrow, says], i) => ({ arrow, says, answer: answer(steps, i) })) }));
  const text = Object.entries(runs).map(([label, steps]) => `<p><strong>${label}.</strong> ${steps.map(([, says]) => says).filter(Boolean).map(escape).join(" ")}</p>`).join("");
  return `
      <figure class="chart" data-runs="${escape(JSON.stringify(data))}">
        <div class="chart-top" hidden></div>
        <div class="chart-scroll">
          <svg viewBox="0 0 ${W} ${height}" role="group" aria-label="${escape(title)}"><defs>${tip("tip")}${tip("back")}</defs>${Object.entries(arrows).map(([id, arrow], i) => arrowSvg(name, id, arrow, boxes, i)).join("")}<path class="trail"/>${Object.entries(boxes).map(([id, box], i) => boxSvg(id, box, i)).join("")}${Object.values(arrows).map(tagSvg).join("")}<g class="spark"><circle r="13"/><circle r="5"/></g><g class="badge"><circle r="11"/><path/></g></svg>
        </div>
        <div class="chart-bar" hidden><button type="button"></button><p></p></div>
        <p class="chart-about" hidden aria-live="polite"></p>
        <details><summary>Read it as text</summary>${text}</details>
      </figure>
      `;
}
