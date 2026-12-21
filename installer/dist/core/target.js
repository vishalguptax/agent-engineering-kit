import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { realpathAllowingMissing, resolveInside } from "./paths.js";
/**
 * The root is the folder's real path: file writes resolve symlinks, so the record's relative paths must be relative
 * to the same real folder (a project under a symlink, such as /tmp on macOS, otherwise records "../private/tmp/…").
 */
export function projectTarget(dir) {
    return { mode: "project", root: realpathAllowingMissing(dir) };
}
/**
 * Claude Code's own config folder: CLAUDE_CONFIG_DIR when set (since 2.1.347 it then stops loading ~/.claude
 * instructions), else ~/.claude. Claude Code doesn't expand ~ in it, so only an absolute path is accepted.
 */
export function globalTarget(homeDir = os.homedir(), configDir = process.env.CLAUDE_CONFIG_DIR) {
    if (!configDir)
        return { mode: "global", root: realpathAllowingMissing(path.join(homeDir, ".claude")) };
    if (!path.isAbsolute(configDir)) {
        throw new Error(`CLAUDE_CONFIG_DIR is "${configDir}", which isn't an absolute path. Claude Code doesn't expand ~ or resolve it from one folder, so set it to an absolute path (or unset it) and run the installer again.`);
    }
    return { mode: "global", root: realpathAllowingMissing(configDir) };
}
/** Claude Code's own folder: `.claude` in a project, the target root itself for a global install. */
export function claudeDirRel(target) {
    return target.mode === "global" ? "" : ".claude";
}
/** The installer's own folder in the target: install record, backups and kit scripts. */
export const KIT_STATE_DIR = ".agent-kit";
export const BACKUP_PREFIX = `${KIT_STATE_DIR}/backup/`;
export function recordRel() {
    return `${KIT_STATE_DIR}/install.json`;
}
export function backupRel(stamp) {
    return `${BACKUP_PREFIX}${stamp}`;
}
/** Where the pre-release installer kept its install record. Only read, to migrate such an install. */
export function legacyRecordRel(target) {
    return path.posix.join(claudeDirRel(target), ".kit-install.json");
}
/** Where the pre-release installer kept its backups (still referenced by migrated records). */
export function legacyBackupPrefix(target) {
    return `${path.posix.join(claudeDirRel(target), ".kit-backup")}/`;
}
/** Absolute path for a POSIX-style path relative to the target root. */
export function absolute(target, rel) {
    return path.join(target.root, ...rel.split("/"));
}
/**
 * Current contents of a target file, or null if it doesn't exist.
 * Throws for paths that escape the target or are symlinks, so nothing outside the target is ever read.
 */
export function readTargetFile(target, rel) {
    const file = resolveInside(target.root, rel);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
}
