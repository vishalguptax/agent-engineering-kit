/**
 * The files the standalone program carries inside it (kit/ and the manifest), by path from the repository root.
 * Null when the installer runs from its folder, as with npx: then the files are read from disk.
 */
let embedded = null;
export function embedAssets(files) {
    embedded = files;
}
/** An embedded file's text, or null when nothing is embedded. Throws for a file the program should carry but doesn't. */
export function embeddedAsset(file) {
    if (!embedded)
        return null;
    if (!Object.hasOwn(embedded, file))
        throw new Error(`This program was built without ${file}. Please report it.`);
    return embedded[file];
}
