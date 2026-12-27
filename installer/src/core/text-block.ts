import { eolOf } from "./json-edit.js";

/** How the kit's markers are written: `<!-- … -->` for Markdown, `# …` for ignore files and shell scripts. */
export type CommentStyle = "html" | "hash";

const MARKER_NAME = "dayonekit";
/** The project's name before 3.0: blocks with these markers are still the kit's, and get the new ones on update. */
const OLD_MARKER_NAME = "agent-engineering-kit";

export function markersFor(style: CommentStyle, name = MARKER_NAME): { start: string; end: string } {
  return style === "html" ? { start: `<!-- ${name}:start -->`, end: `<!-- ${name}:end -->` } : { start: `# ${name}:start`, end: `# ${name}:end` };
}

/**
 * Puts `content` between the kit's markers: replaces an existing block, or appends one after a blank line.
 * Keeps the file's line endings. A second block, which an older installer may have added, is removed.
 */
export function upsertBlock(existing: string | null, content: string, style: CommentStyle = "html"): { text: string; changed: boolean } {
  const { start, end } = markersFor(style);
  const eol = eolOf(existing ?? "");
  const block = [start, ...content.replace(/\r\n/g, "\n").trimEnd().split("\n"), end, ""].join(eol);
  if (existing === null) return { text: block, changed: true };

  const second = findSecond(existing, style);
  const single = second ? cut(existing, second) : existing;
  const found = findBlock(single, style);
  if (found) {
    const text = single.slice(0, found.start) + block + single.slice(found.end);
    return { text, changed: text !== existing };
  }
  const separator = existing.endsWith(eol) ? eol : eol + eol;
  return { text: existing + separator + block, changed: true };
}

/** Removes the kit's block and the blank line that was added in front of it. */
export function removeBlock(text: string, style: CommentStyle = "html"): { text: string; found: boolean } {
  const second = findSecond(text, style);
  const single = second ? cut(text, second) : text;
  const found = findBlock(single, style);
  return found ? { text: cut(single, found), found: true } : { text, found: false };
}

/** A block with the old markers next to one with the current ones, unless it's an example in a code fence. */
function findSecond(text: string, style: CommentStyle): { start: number; end: number } | null {
  if (!findNamed(text, style, MARKER_NAME) || !text.includes(markersFor(style, OLD_MARKER_NAME).start)) return null;
  const before = text.slice(0, text.indexOf(markersFor(style, OLD_MARKER_NAME).start));
  const isInFence = (before.match(/^ *(```|~~~)/gm) ?? []).length % 2 === 1;
  return isInFence ? null : findNamed(text, style, OLD_MARKER_NAME);
}

function cut(text: string, block: { start: number; end: number }): string {
  const eol = eolOf(text);
  const start = text.slice(0, block.start).endsWith(eol + eol) ? block.start - eol.length : block.start;
  return text.slice(0, start) + text.slice(block.end);
}

/** Adds `section` just before the kit's block, or at the end (after a blank line) if there is no block yet. */
export function insertBeforeBlock(text: string, section: string, style: CommentStyle = "html"): string {
  const eol = eolOf(text);
  const normalized = section.replace(/\r?\n/g, eol);
  const found = findBlock(text, style);
  if (found) return text.slice(0, found.start) + normalized + eol + text.slice(found.start);
  return text + (text.endsWith(eol) ? eol : eol + eol) + normalized;
}

export function hasBlock(text: string, style: CommentStyle = "html"): boolean {
  return findBlock(text, style) !== null;
}

/** Locates the block including the line break after the end marker. Throws if the markers are damaged. */
function findBlock(text: string, style: CommentStyle): { start: number; end: number } | null {
  return findNamed(text, style, MARKER_NAME) ?? findNamed(text, style, OLD_MARKER_NAME);
}

function findNamed(text: string, style: CommentStyle, name: string): { start: number; end: number } | null {
  const { start: startMarker, end: endMarker } = markersFor(style, name);
  const start = text.indexOf(startMarker);
  const end = text.indexOf(endMarker);
  if (start === -1 && end === -1) return null;
  if (start === -1 || end === -1 || end < start || text.indexOf(startMarker, start + 1) !== -1) {
    throw new Error(
      `The ${name} markers in this file are incomplete or out of order. ` +
        `Make sure there is exactly one "${startMarker}" followed by one "${endMarker}", then run the installer again.`,
    );
  }
  let blockEnd = end + endMarker.length;
  if (text.startsWith("\r\n", blockEnd)) blockEnd += 2;
  else if (text.startsWith("\n", blockEnd)) blockEnd += 1;
  return { start, end: blockEnd };
}
