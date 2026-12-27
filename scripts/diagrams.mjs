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
  change: {
    height: 672,
    title: "What checks the work, from your request to the merge",
    boxes: {
      you: ["you", 110, 80, "You ask|for a change", "In your own words, in any AI tool the kit is set up for."],
      plan: ["box", 350, 80, "The agent plans|by the kit’s rules", "The rules in AGENTS.md ask for a plan before anything bigger than a small fix.", "instructions/agents-block.md"],
      approve: ["ask", 590, 80, "Do you approve|the plan?", "Changing a plan is cheaper than changing code. Nothing is edited before your yes."],
      edit: ["box", 590, 235, "The agent|edits files", "Only what the plan needs. Private files such as .env are blocked in tools that support it."],
      format: ["box", 350, 235, "Format hook|tidies the file", "Your tool starts it after each edit. It runs the formatter your project already uses, such as Prettier or ruff.", "hooks/format.mjs"],
      quick: ["ask", 110, 235, "Do quick|checks pass?", "Lint and types on the edited file, after every edit, if you turned continuous checks on. A pass prints nothing.", "hooks/sense.mjs", { optional: true }],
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
      plan: ["box", 445, 170, "Plan file|what “done” means", "Saved in .agent-kit/plans/. Every “done when” line is something that passes or fails.", "templates/plan-template.md", { w: 146 }],
      approve: ["ask", 262, 170, "You approve|the plan?", "No code before your yes.", "skills/feature/SKILL.md", { w: 150, h: 84 }],
      test: ["box", 95, 290, "Writes a test|that fails", "First it proves the test can catch the problem. Without a test setup, it agrees another check with you.", "skills/feature/SKILL.md", { w: 146 }],
      code: ["box", 270, 290, "Makes it pass|and tidies up", "The smallest change that works. After every edit, the hooks run.", "skills/feature/SKILL.md", { w: 146 }],
      more: ["ask", 445, 290, "Another|slice?", "The feature is built in small slices, and the code works after each one.", "skills/feature/SKILL.md", { w: 134, h: 84 }],
      verify: ["ask", 620, 290, "Do all|checks pass?", "Your project’s own commands, and the feature tried for real.", "skills/verify-change/SKILL.md", { w: 146 }],
      simplify: ["box", 620, 415, "Simplifier agent|removes the excess", "Same behaviour, less code. Then it’s checked again.", "agents/code-simplifier.md", { w: 146 }],
      review: ["box", 445, 415, "Reviewer agents|with fresh eyes", "Tests, hidden errors, security, and the UI when it changed. They get the change and the plan, not the author’s excuses.", "agents", { w: 146 }],
      found: ["ask", 262, 415, "Real problems|found?", "Must-fix findings are fixed. The rest is reported to you.", "skills/feature/SKILL.md", { w: 150, h: 84 }],
      report: ["you", 95, 530, "You get a report|with the evidence", "What changed, the proof for each “done when” line, and what wasn’t checked.", "skills/feature/SKILL.md", { w: 146 }],
      ship: ["box", 270, 530, "Commits|when you ask", "Small commits and a clear pull request text. Never before you ask.", "skills/ship-change/SKILL.md", { w: 146 }],
      pr: ["box", 445, 530, "Pull request|checked once more", "By your CI, by your tool’s reviewer if you use one, and by a person.", "review/REVIEW.md", { w: 146 }],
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
        ["a3", "A helper maps the code that’s already there."],
        ["a4", "It asks what isn’t clear, and you decide."],
        ["a5", "Another helper designs the change to fit your code."],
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
        ["c1", "A helper removes what isn’t needed."],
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
    title: "How the agent knows what to do",
    boxes: {
      session: ["box", 95, 40, "A session starts", "You open your AI tool in the project. Nothing of the kit is running."],
      rules: ["box", 95, 125, "It reads AGENTS.md|short rules, always on", "About 700 tokens in every session. Claude Code gets there through CLAUDE.md. Your own rules in the file come first.", "instructions/agents-block.md", { w: 160 }],
      kind: ["ask", 95, 235, "What kind|of task?", "The rules say which skill fits. You can also start one yourself, for example with /feature.", "instructions/agents-block.md", { w: 160 }],
      quick: ["box", 370, 135, "quick-fix skill|size it, fix it, prove it", "If the fix turns out bigger than a few files, it stops and says so.", "skills/quick-fix/SKILL.md"],
      fresh: ["box", 370, 235, "new-project skill|one passing test first", "Starts with a small version that runs, before any feature.", "skills/new-project/SKILL.md"],
      feature: ["box", 370, 335, "feature skill|plan, build, review", "Loaded only when it’s needed, so other tasks don’t pay for its text.", "skills/feature/SKILL.md"],
      helpers: ["box", 370, 450, "Helper agents|explore, design, review", "Each works in its own fresh context and returns a report. Reviewers can’t edit in tools that support that.", "agents", { w: 164 }],
      book: ["box", 95, 450, "RULES.md|one section at a time", "The full rulebook. It’s for looking things up, so it isn’t loaded in every session.", "rules/RULES.md"],
      verify: ["box", 620, 235, "verify-change skill|runs the real checks", "Runs your project’s own commands and tries the changed behaviour, not only the tests.", "skills/verify-change/SKILL.md"],
      report: ["you", 620, 60, "You get a report|with the evidence", "What changed, which commands ran and what they said, and what wasn’t checked."],
    },
    arrows: {
      read: [[95, 67], [95, 98]],
      size: [[95, 152], [95, 189]],
      small: [[175, 235], [195, 235], [195, 135], [295, 135], "Small fix", [245, 135]],
      empty: [[175, 235], [295, 235], "New project", [245, 235]],
      big: [[175, 235], [195, 235], [195, 335], [295, 335], "Feature", [245, 335]],
      look: [[95, 423], [95, 350], [295, 350], "", [0, 0]],
      send: [[350, 362], [350, 423]],
      back: [[390, 423], [390, 362]],
      quickDone: [[445, 135], [595, 135], [595, 208]],
      freshDone: [[445, 235], [545, 235]],
      featureDone: [[445, 335], [620, 335], [620, 262]],
      tell: [[645, 208], [645, 87]],
    },
    runs: {
      "A feature": [
        ["read", "You open your tool. It reads AGENTS.md, as it always does."],
        ["size", "You ask for something. The rules make the agent size it first."],
        ["big", "It’s a feature, so the agent opens the feature skill."],
        ["look", "It looks up one section of the rulebook when a step needs it."],
        ["send", "It sends helpers to explore the code, design the change, and later review it."],
        ["back", "Each comes back with findings only, so the main context stays clean."],
        ["featureDone", "When it’s built, it has to be proven."],
        ["tell", "You get what changed, the proof, and what wasn’t checked."],
      ],
      "A small fix": [
        ["read", "You open your tool. It reads AGENTS.md."],
        ["size", "You report a small bug."],
        ["small", "No ceremony: the quick-fix skill writes a failing test, then the smallest fix."],
        ["quickDone", "The same proof is needed as for a big change."],
        ["tell", "A few lines: the cause, the fix, the evidence."],
      ],
      "A new project": [
        ["read", "An empty folder with the kit in it."],
        ["size", "You describe an idea."],
        ["empty", "The agent agrees the basics with you, then builds a skeleton that runs."],
        ["freshDone", "One real test passes before any feature is added."],
        ["tell", "You get a project the next task can build on."],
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
      safe: ["box", 85, 190, "Protected files|unchanged?", "Files you listed in .agent-kit/protected, such as acceptance tests.", "checks/check.sh", { w: 142 }],
      honest: ["box", 262, 190, "No test skipped|or error hidden?", "Looks for skipped or deleted tests and new comments that silence an error, unless a line says it’s intended.", "checks/anti-cheat.sh", { w: 142 }],
      fast: ["box", 439, 190, "Quick checks|lint, types", "The [fast] commands from .agent-kit/checks.conf. You choose them.", "checks/check.sh", { w: 142 }],
      full: ["box", 616, 190, "Full checks|tests, build", "The [gate] commands from .agent-kit/checks.conf. In a monorepo, only for the parts that changed.", "checks/check.sh", { w: 142 }],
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
  const hasNote = kind === "box" && lines.length === 2 && lines[0] !== "The agent" && /(skill|\.md|agents?|checks|project|file)$/.test(lines[0]);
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
    if (!next || !isAsk(boxAt(boxes, next.points[0])) || !/checks|CI|good|plan|problems/.test(boxes[boxAt(boxes, next.points[0])][3])) return "";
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
