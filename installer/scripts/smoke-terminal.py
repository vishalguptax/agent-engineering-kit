"""Runs install.sh as `curl … | bash` would, in a real terminal without Node, and presses Enter to install.

Usage: python3 installer/scripts/smoke-terminal.py <folder with the .gz files and SHA256SUMS> <version>
Checks what only a terminal can show: the keyboard works although the script itself arrives on stdin.
"""
import fcntl, os, pathlib, pty, select, struct, subprocess, sys, tempfile, termios, time

release, version = pathlib.Path(sys.argv[1]).resolve(), sys.argv[2]
script = pathlib.Path(__file__).resolve().parents[2] / "install.sh"
root = pathlib.Path(tempfile.mkdtemp(prefix="dayonekit terminal ")).resolve()
app, home, bin_ = root / "app", root / "home", root / "bin"
for folder in (app / ".claude", home, bin_):
    folder.mkdir(parents=True)
for tool in "sh bash curl uname awk sed cat cut tr wc mktemp rm mkdir mv chmod gzip sha256sum shasum perl openssl sleep stty ls ps readlink ln git grep sysctl".split():
    found = subprocess.run(["which", tool], capture_output=True, text=True).stdout.strip()
    if found:
        (bin_ / tool).symlink_to(found)
subprocess.run(["git", "init", "-q", str(app)], check=True)
env = {"HOME": str(home), "PATH": str(bin_), "TERM": "xterm-256color", "LANG": "en_US.UTF-8", "DAYONEKIT_VERSION": version, "DAYONEKIT_DOWNLOAD_URL": release.as_uri()}

pid, terminal = pty.fork()
if pid == 0:
    os.chdir(app)
    os.execve(str(bin_ / "bash"), ["bash", "-c", f"cat '{script}' | bash"], env)
fcntl.ioctl(terminal, termios.TIOCSWINSZ, struct.pack("HHHH", 50, 100, 0, 0))
shown, pressed, deadline = b"", False, time.time() + 120
while time.time() < deadline:
    if select.select([terminal], [], [], 0.2)[0]:
        try:
            data = os.read(terminal, 65536)
        except OSError:
            break
        if not data:
            break
        shown += data
    elif not pressed and "enter select".encode() in shown:
        os.write(terminal, b"\r")
        pressed = True
else:
    os.kill(pid, 9)
status = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
text = shown.decode("utf-8", "replace")
problems = [name for name, ok in {
    "exit code 0": status == 0,
    "the logo": "█████████▄▄" in text,
    "the checksum step": "checksum matches" in text,
    "the closing summary": "✓" in text and "Installed" in text,
    "the kit's files": (app / ".agent-kit/run.sh").exists() and (app / "AGENTS.md").exists(),
    "the cursor shown again": text.rstrip().endswith("\x1b[?25h"),
}.items() if not ok]
if problems:
    print(text)
    sys.exit(f"Missing: {', '.join(problems)} (exit code {status})")
print("ok  install.sh in a terminal: logo, download, keyboard, install")
