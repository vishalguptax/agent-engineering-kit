#!/usr/bin/env node
// DayOneKit — notification hook.
// Plays a sound and shows a desktop notification when the agent needs you, has finished, or was stopped by an error.
// The tool decides when: Claude Code sends these events only after you've been away from the keyboard for a while.
// Turn it off for yourself with DAYONEKIT_NOTIFY=off.
// Usage: node .dayonekit/notify.mjs --from <tool>   (the tool's hook JSON arrives on stdin)
// It never blocks the agent: no output, always exit 0, and the notification runs after this script has ended.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = { claude: "Claude Code", copilot: "GitHub Copilot" };

const WAITING = { status: "waiting", text: "Waiting for your answer or approval." };
const LIMIT = { status: "stopped", text: "Stopped at a usage limit." };
const EVENTS = new Map([
  ["permission_prompt", WAITING],
  ["elicitation_dialog", WAITING],
  ["elicitation_url_dialog", WAITING],
  ["agent_needs_input", WAITING],
  ["quota_auto_resume_stale", { status: "waiting", text: "The usage limit has reset. Press Enter to continue." }],
  ["quota_auto_resume_disabled", LIMIT],
  ["idle_prompt", { status: "finished", text: "Finished. It's your turn." }],
  ["agent_completed", { status: "finished", text: "A background session has ended." }],
]);

const SOUNDS = {
  waiting: { mac: "Ping", windows: "Exclamation", linux: "message-new-instant" },
  finished: { mac: "Glass", windows: "Asterisk", linux: "complete" },
  stopped: { mac: "Basso", windows: "Hand", linux: "dialog-error" },
};

/** What to tell the user about this event, or null when they don't need to do anything. */
export function statusOf(payload) {
  if (payload?.hook_event_name === "StopFailure") return ["rate_limit", "billing_error"].includes(payload.error) ? LIMIT : { status: "stopped", text: "Stopped by an error." };
  return EVENTS.get(payload?.notification_type) ?? null;
}

/** The programs that show and play it on this system. In each list, the next one runs only if the one before isn't installed. */
export function commandsFor(system, status, rawTitle, text, banner = true) {
  // The folder's name comes from the project, so keep only characters that mean nothing to a shell or PowerShell.
  const title = rawTitle.replace(/[^\p{L}\p{N} .:_-]/gu, "").trim();
  const sound = SOUNDS[status];
  if (system === "darwin") {
    const show = ["osascript", ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", title, text]];
    return [[["afplay", [`/System/Library/Sounds/${sound.mac}.aiff`]]], ...(banner ? [[show]] : [])];
  }
  if (system === "win32") {
    const script = [
      "Add-Type -AssemblyName System.Windows.Forms, System.Drawing",
      `[System.Media.SystemSounds]::${sound.windows}.Play()`,
      "$n = New-Object System.Windows.Forms.NotifyIcon",
      "$n.Icon = [System.Drawing.SystemIcons]::Information",
      "$n.Visible = $true",
      `$n.ShowBalloonTip(5000, '${title}', '${text.replaceAll("'", "''")}', 'Info')`,
      "Start-Sleep -Seconds 6",
      "$n.Dispose()",
    ].join("\n");
    return [[["powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")]]]];
  }
  const play = [["canberra-gtk-play", ["-i", sound.linux]], ["paplay", [`/usr/share/sounds/freedesktop/stereo/${sound.linux}.oga`]]];
  return [play, ...(banner ? [[["notify-send", ["--app-name=DayOneKit", "--", title, text]]]] : [])];
}

function main() {
  const { env } = process;
  const from = process.argv[process.argv.indexOf("--from") + 1];
  if (!Object.hasOwn(TOOLS, from) || env.DAYONEKIT_NOTIFY === "off" || env.CI) return;
  // Cursor and Devin also run .claude/settings.json hooks, and have their own notifications.
  if (from === "claude" && (env.CURSOR_VERSION || env.DEVIN_PROJECT_DIR)) return;
  const personal = path.join(homedir(), ".claude/.dayonekit/notify.mjs");
  if (from === "claude" && existsSync(personal) && realpathSync(personal) !== realpathSync(fileURLToPath(import.meta.url))) return;

  const payload = JSON.parse(readFileSync(0, "utf8"));
  const found = statusOf(payload);
  if (!found) return;
  const folder = typeof payload.cwd === "string" ? path.basename(payload.cwd) : "";
  // These terminals already show Claude Code's own notification, so only add the sound.
  const banner = !(from === "claude" && (env.TERM_PROGRAM === "ghostty" || env.KITTY_WINDOW_ID));
  const system = env.WSL_DISTRO_NAME ? "win32" : process.platform;
  for (const choices of commandsFor(system, found.status, folder ? `${TOOLS[from]}: ${folder}` : TOOLS[from], found.text, banner)) start(choices);
}

function start([command, ...others]) {
  if (!command) return;
  const child = spawn(command[0], command[1], { detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", () => start(others));
  child.unref();
}

if (process.argv.includes("--from")) {
  try {
    main();
  } catch {
    // A missed notification must never interrupt the agent.
  }
  process.exitCode = 0;
}
