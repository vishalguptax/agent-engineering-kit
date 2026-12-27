#!/usr/bin/env node
import { parseCliArgs, usage } from "./args.js";
import { runCli } from "./cli.js";
import { describeComponents, describeTools } from "./terminal.js";
import { loadManifest } from "./core/manifest.js";
import { runSetup, runWizard } from "./wizard.js";
const MIN_NODE_MAJOR = 18;
async function main() {
    if (Number(process.versions.node.split(".")[0]) < MIN_NODE_MAJOR) {
        console.error(`Node.js ${MIN_NODE_MAJOR} or newer is required (you have ${process.versions.node}).`);
        return 1;
    }
    const manifest = loadManifest();
    const help = usage(Object.keys(manifest.presets));
    let options;
    try {
        options = parseCliArgs(process.argv.slice(2));
    }
    catch (error) {
        console.error(`${error.message}\n\n${help}`);
        return 2;
    }
    if (options.isHelp) {
        console.log(help);
        return 0;
    }
    if (options.isVersion) {
        console.log(manifest.kitVersion);
        return 0;
    }
    if (options.isListTools) {
        console.log(describeTools().join("\n"));
        return 0;
    }
    if (options.isListComponents) {
        console.log(describeComponents(manifest).join("\n"));
        return 0;
    }
    if (options.target || options.isGlobal)
        return runCli(manifest, options);
    if (!process.stdin.isTTY) {
        console.error(`No interactive terminal here, so use the flags instead (e.g. --target <path> --yes).\n\n${help}`);
        return 2;
    }
    const io = { input: process.stdin, output: process.stdout };
    return options.isTerminal ? runWizard(manifest, io) : runSetup(manifest, io);
}
main().then((code) => {
    process.exitCode = code;
}, (error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
});
