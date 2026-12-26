import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { KIT_ROOT } from "../src/core/manifest.js";

const kitFile = (...parts: string[]) => readFileSync(path.join(KIT_ROOT, ...parts), "utf8");
const verifier = kitFile("agents", "verifier.md");
const verifyChange = kitFile("skills", "verify-change", "SKILL.md");

/** Asserts that each phrase appears, in this order. */
function assertInOrder(text: string, phrases: string[]): void {
  let from = 0;
  for (const phrase of phrases) {
    const at = text.indexOf(phrase, from);
    assert.notEqual(at, -1, `"${phrase}" is missing or out of order`);
    from = at + phrase.length;
  }
}

test("the verifier says how to exercise every kind of project", () => {
  const types = ["API or backend", "Job, queue or webhook", "Web", "Mobile", "Desktop", "CLI, terminal UI or library", "Data or migration", "Infrastructure", "AI feature", "Hardware, games and anything else"];
  for (const type of types) assert.ok(verifier.includes(`- **${type}:**`), type);
  assert.match(verifier, /Pick by what changed/);
});

test("the verifier uses the cheapest proof first, and screenshots only for a change in looks", () => {
  assertInOrder(verifier, ["cheapest proof", "direct call or command", "screen read as text", "screenshot only when the look could have changed"]);
});

test("one full pass is usually enough: visible problems are fixed first, and the verifier stops once the change is proven", () => {
  assert.match(verifier, /the normal case, one failure case.*stop once all of these are proven/);
  assert.match(verifyChange, /Fix problems you already see before starting it/);
});

test("the verifier's checks are safe to run", () => {
  assert.match(verifier, /test data and a local or test environment, never production/);
  assert.match(verifier, /disposable copy/);
  assert.match(verifier, /Never apply/);
});

test("the verifier hands back the checks it has no tool for, and verify-change does them", () => {
  assert.match(verifier, /can't reach the tool a check needs, list the exact steps and expected result under "NOT verified"/);
  assert.match(verifyChange, /verifier couldn't reach a tool you have.*do its listed checks yourself/);
});

test("verify-change picks a tool in a fixed order, and asks only when there is none", () => {
  assertInOrder(verifyChange, ["what I or `.agent-kit/verify.md` say", "what the project already uses", "already installed or connected", "If there is none, ask me once, in plain words"]);
  assert.match(verifyChange, /what it does, why you recommend it.*I'll check it myself/);
  assert.match(verifyChange, /if you can't ask, report the check as not verified/);
});

test("no tool is installed without a yes", () => {
  assert.ok(verifyChange.includes("Never install anything without my yes"));
  assert.ok(verifier.includes("Never install tools"), "the verifier works on its own, so it needs the rule too");
});

test("verify-change reruns only the failed check while fixing, then everything once", () => {
  assertInOrder(verifyChange, ["rerun only the check that failed", "3 attempts on the same failure", "run the full verification from step 1 again", "Only a full pass counts"]);
});

test("verify-change passes on the tool the user named, and keeps a test for an important flow", () => {
  assert.match(verifyChange, /tell it any tool I named/);
  assert.match(verifyChange, /important user flow with a lasting test if a suite exists/);
});

test("verify-change saves the chosen tool with the project's notes", () => {
  assert.match(verifyChange, /how to exercise it and with which tool/);
});

test("both files stay short: at most 350 words more than the 946 they had", () => {
  const words = `${verifier}\n${verifyChange}`.split(/\s+/).filter(Boolean).length;
  assert.ok(words <= 946 + 350, `${words} words`);
});

test("the rulebook asks for a check in the running app, not only in a browser", () => {
  assert.ok(kitFile("rules", "RULES.md").includes("Check the result in the running app, at the screen sizes it supports"));
});
