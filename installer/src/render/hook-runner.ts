import type { ArrayAddition } from "../core/json-merge.js";

/** Runs a hook script with Node, or with the DayOneKit program on a computer without Node. */
export const RUN_SCRIPT = ".dayonekit/run.sh";

/** `node "<folder>/<name>.mjs" …` → `sh "<folder>/run.sh" <name>.mjs …`, everywhere in a hook entry. */
export function viaRunner(addition: ArrayAddition): ArrayAddition {
  return { ...addition, items: addition.items.map(rewrite) as ArrayAddition["items"] };
}

function rewrite(value: unknown): unknown {
  if (typeof value === "string") return value.replace(/^node ("?)(.+)\/([\w-]+\.mjs)\1(?= )/, "sh $1$2/run.sh$1 $3");
  if (Array.isArray(value)) return value.map(rewrite);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, rewrite(inner)]));
  return value;
}
