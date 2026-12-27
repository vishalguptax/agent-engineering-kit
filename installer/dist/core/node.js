import { accessSync, constants } from "node:fs";
import path from "node:path";
/** Whether this computer can run `node`: true under Node itself; the standalone program looks on the PATH. */
export function hasNode(isStandalone = process.versions.bun !== undefined, env = process.env) {
    if (!isStandalone)
        return true;
    const isWindows = process.platform === "win32";
    return (env.PATH ?? env.Path ?? "").split(path.delimiter).some((dir) => {
        if (dir === "")
            return false;
        try {
            accessSync(path.join(dir, isWindows ? "node.exe" : "node"), isWindows ? constants.F_OK : constants.X_OK);
            return true;
        }
        catch {
            return false;
        }
    });
}
