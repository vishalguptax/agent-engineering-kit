import { existsSync, readFileSync, renameSync } from "node:fs";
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
export const KIT_STATE_DIR = ".dayonekit";
/** What that folder was called before 3.0. An update moves it, with everything in it, to the new name. */
export const OLD_STATE_DIR = ".agent-kit";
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
/** True while an install from before 3.0 still has its folder under the old name. */
export function usesOldFolder(target) {
    return existsSync(absolute(target, `${OLD_STATE_DIR}/install.json`)) && !existsSync(absolute(target, recordRel()));
}
/** Why the old folder can't be moved to its new name, or null when it can (or needn't be). */
export function moveProblem(target) {
    if (!usesOldFolder(target) || !existsSync(absolute(target, KIT_STATE_DIR)))
        return null;
    return `The kit's folder is now called ${KIT_STATE_DIR}/, but this project has both ${OLD_STATE_DIR}/ (with the install record) and ${KIT_STATE_DIR}/. Move your files from ${KIT_STATE_DIR}/ into ${OLD_STATE_DIR}/, remove ${KIT_STATE_DIR}/ and run the installer again.`;
}
/** Gives the old folder its new name; false when there is none. One rename, so it's never left half moved. */
export function moveOldFolder(target) {
    if (!usesOldFolder(target))
        return false;
    const from = resolveInside(target.root, OLD_STATE_DIR);
    const to = resolveInside(target.root, KIT_STATE_DIR);
    try {
        renameSync(from, to);
        return true;
    }
    catch (error) {
        throw new Error(`Nothing was changed: ${OLD_STATE_DIR}/ couldn't be renamed to ${KIT_STATE_DIR}/ (${error.code}). Close programs that use files in it, then run the installer again.`);
    }
}
/** Undoes moveOldFolder after a failed update. */
export function moveFolderBack(target) {
    renameSync(resolveInside(target.root, KIT_STATE_DIR), resolveInside(target.root, OLD_STATE_DIR));
}
/**
 * Current contents of a target file, or null if it doesn't exist.
 * Throws for paths that escape the target or are symlinks, so nothing outside the target is ever read.
 * Until apply moves the old folder, this shows the target as it will be after the move.
 */
export function readTargetFile(target, rel) {
    if (usesOldFolder(target)) {
        if (rel.startsWith(`${OLD_STATE_DIR}/`))
            return null;
        if (rel.startsWith(`${KIT_STATE_DIR}/`))
            rel = OLD_STATE_DIR + rel.slice(KIT_STATE_DIR.length);
    }
    const file = resolveInside(target.root, rel);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
}
