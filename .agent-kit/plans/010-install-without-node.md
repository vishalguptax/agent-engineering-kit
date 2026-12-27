# Plan 010: Install without Node, from a terminal that looks good

## Goal
`curl -fsSL …/install.sh | bash` sets DayOneKit up on a computer without Node.js. `npx dayonekit` keeps working. Both show the same clean, branded setup.

## Changes
1. **Standalone program.** `installer/scripts/build-standalone.ts` packs the installer and `kit/` into one program per system with Bun (macOS, Linux glibc and musl, Windows), gzipped, with `SHA256SUMS`.
2. **`install.sh`.** Finds the system, downloads the program from the GitHub release, checks its SHA-256, puts it in `~/.dayonekit/bin` and starts the setup in the current folder. Arguments are passed on.
3. **Hooks without Node.** When the computer has no Node, hook entries call `.agent-kit/run.sh`, which uses Node if it's there and the DayOneKit program if not. Installs made with Node keep their entries. Once a project uses `run.sh`, it stays, so teammates don't flip it back and forth.
4. **The look.** Logo, brand colours and a progress bar, in `install.sh` and the setup. Falls back to 256 or 16 colours, none with `NO_COLOR`, and plain text without a terminal.
5. **Releases.** The GitHub release and its programs no longer wait for npm.

## Security
- The program never reads `.env` or `bunfig.toml` from the folder it runs in: a cloned project must not run code through the installer or a hook.
- `install.sh` stops on a missing or wrong checksum, only follows HTTPS, and runs nothing until it has been downloaded whole.

## Done means
- Type-check, tests and builds pass, on macOS, Linux and Windows for the program itself.
- With no Node on the PATH: `install.sh` installs, and the format and stop-gate hooks work.
- An existing 1.9.1 or npx install gets no `run.sh` and the same hook entries.

## Left out
A PowerShell installer: Windows uses `npx`, or `install.sh` in Git Bash.
