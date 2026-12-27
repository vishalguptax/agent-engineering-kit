# installer/

The DayOneKit installer: a quick terminal setup, guided terminal steps, and a scriptable CLI, all on one core.

- **Using it:** see the [repo README](../README.md#quick-start) and [docs/how-it-works.md](../docs/how-it-works.md), which cover flags, the setup steps, merges, backups, uninstall and safety.
- **Developing it:** see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Layout

```
installer/
├── kit.manifest.json   every installable component: the single source of truth for the setup, CLI and docs
├── src/
│   ├── index.ts        entry: flags → CLI, the quick setup, or the guided steps
│   ├── cli.ts          flag-driven mode
│   ├── wizard.ts       the quick setup, and the guided steps behind Customize… / --terminal
│   ├── terminal.ts     shared terminal input/output
│   ├── args.ts         flag parsing and usage text
│   ├── core/           scan, plan, apply, merge, uninstall, record, path safety (no UI code)
│   ├── tools/          one profile per AI tool (data), detection, shared-folder choice, capabilities
│   └── render/         per-format writers: skills, agents (Markdown variants, Codex TOML), hooks, secret guard
├── scripts/            dev scripts (npm run standalone → the programs ../install.sh downloads; npm run docs → ../docs/components.md and ../docs/supported-tools.md)
├── test/               node:test suites and fixtures
└── dist/               compiled output, committed so users need no npm install
```

The kit content it installs lives in [`../kit/`](../kit) and is read at runtime.

## Scripts

| Command | Does |
|---|---|
| `npm test` | All tests |
| `npm run typecheck` | Type-check src, tests and scripts |
| `npm run dev` | Run the quick setup from source |
| `npm run build` | Rebuild `dist/` (commit it) |
| `npm run docs` | Regenerate `../docs/components.md` and `../docs/supported-tools.md` (commit them) |
| `npm run standalone` | Build the programs for computers without Node into `standalone/` (`-- --only linux-x64` for one) |
| `npm run smoke-standalone` | Try a built program: install, hooks and uninstall, with no Node on the PATH |
| `npm run audit-profiles` | List every tool's docs links, oldest check first, to re-verify the profiles |

Dependencies are dev-only and pinned: `typescript` (build), `tsx` (run TypeScript in dev and tests), `@types/node`.
