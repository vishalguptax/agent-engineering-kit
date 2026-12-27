/**
 * The files the standalone program carries inside it (kit/ and the manifest), by path from the repository root.
 * Null when the installer runs from its folder, as with npx: then the files are read from disk.
 */
let embedded: Readonly<Record<string, string>> | null = null;

export function embedAssets(files: Readonly<Record<string, string>>): void {
  embedded = files;
}

/** An embedded file's text, or null when nothing is embedded. Throws for a file the program should carry but doesn't. */
export function embeddedAsset(file: string): string | null {
  if (!embedded) return null;
  if (!Object.hasOwn(embedded, file)) throw new Error(`This program was built without ${file}. Please report it.`);
  return embedded[file];
}
