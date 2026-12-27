#!/bin/sh
# DayOneKit installer: https://github.com/vishalguptax/dayonekit
#
#   curl -fsSL https://dayonekit.vishalg.in/install.sh | bash
#
# What it does: downloads the DayOneKit program for this computer from its GitHub release, checks its SHA-256,
# puts it in ~/.dayonekit/bin and starts the setup in the current folder. It needs no Node.js, uses no sudo and
# doesn't edit your shell profile. The setup shows every change and writes nothing until you say yes.
#
# Options for the setup go after "-s --":  … | bash -s -- --target . --preset recommended --yes
# Settings: DAYONEKIT_VERSION (a version, instead of the latest), DAYONEKIT_HOME (instead of ~/.dayonekit),
#           DAYONEKIT_DOWNLOAD_URL (a folder with the release files, for a mirror), NO_COLOR.
# To remove the program: rm -rf ~/.dayonekit, and ~/.local/bin/dayonekit if it links there.

# The braces make the shell read the whole script before it runs any of it, so a download cut off halfway runs nothing.
{
set -eu

REPO=https://github.com/vishalguptax/dayonekit

main() {
  home="${DAYONEKIT_HOME:-$HOME/.dayonekit}"
  program="$home/bin/dayonekit"
  tmp=""
  new=""
  download_pid=""
  look
  trap cleanup EXIT
  trap 'cancelled' INT TERM

  command -v curl >/dev/null 2>&1 || fail "This needs curl, which isn't installed."
  find_system
  logo
  step "$system_name"

  version="${DAYONEKIT_VERSION:-}"
  version="${version#v}"
  if [ -z "$version" ]; then latest_version; fi
  case "$version" in *[!0-9A-Za-z.-]* | '') fail "\"$version\" isn't a version number." ;; esac

  if [ -x "$program$exe" ] && [ "$("$program$exe" --version 2>/dev/null || true)" = "$version" ]; then
    step "DayOneKit $version is already on this computer"
  else
    install_program
  fi
  link_program
  start_setup "$@"
}

# ---------- the look ----------

look() {
  fancy=0
  if [ -t 1 ] && [ "${TERM:-dumb}" != dumb ] && [ -z "${CI:-}" ]; then
    case "${LC_ALL:-${LC_CTYPE:-${LANG:-}}}" in *[Uu][Tt][Ff]-8* | *[Uu][Tt][Ff]8*) fancy=1 ;; esac
    if [ "$(uname -s)" = Darwin ]; then fancy=1; fi
  fi
  esc=$(printf '\033')
  accent='' good='' bad='' dim='' bold='' off=''
  l1='' l2='' l3='' l4='' l5='' l6='' l7=''
  if [ "$fancy" -eq 1 ] && [ -z "${NO_COLOR+set}" ]; then
    dim="${esc}[2m" bold="${esc}[1m" off="${esc}[0m"
    case "${COLORTERM:-}" in
      truecolor | 24bit)
        accent="${esc}[38;2;91;140;255m" good="${esc}[38;2;52;190;120m" bad="${esc}[38;2;240;98;98m"
        l1="${esc}[38;2;138;172;255m" l2="${esc}[38;2;120;159;255m" l3="${esc}[38;2;103;147;255m"
        l4="${esc}[38;2;87;134;250m" l5="${esc}[38;2;72;121;243m" l6="${esc}[38;2;58;108;235m"
        l7="${esc}[38;2;45;95;226m"
        ;;
      *)
        case "$TERM" in
          *256*)
            accent="${esc}[38;5;69m" good="${esc}[38;5;78m" bad="${esc}[38;5;203m"
            l1="${esc}[38;5;111m" l2="$l1" l3="$accent" l4="$accent" l5="$accent" l6="${esc}[38;5;63m" l7="${esc}[38;5;63m"
            ;;
          *)
            accent="${esc}[36m" good="${esc}[32m" bad="${esc}[31m"
            l1="$accent" l2="$accent" l3="$accent" l4="$accent" l5="$accent" l6="$accent" l7="$accent"
            ;;
        esac
        ;;
    esac
  fi
}

logo() {
  if [ "$fancy" -eq 0 ]; then
    echo "DayOneKit installer"
    return
  fi
  columns=$(stty size 2>/dev/null </dev/tty | cut -d' ' -f2) || columns=80
  if [ "${columns:-80}" -ge 65 ] 2>/dev/null; then
    cat <<LOGO

  ${l1}█████████▄${off}
  ${l2}███▀▀   ███▄${off}
  ${l3}██  ▄   █████${off}    ${bold}DayOneKit${off}
  ${l4}█████   █████${off}    One shared setup for every AI coding agent
  ${l5}█████   █████${off}
  ${l6}█████   ███▀${off}     ${dim}Rules, skills, agents and real checks, in any project${off}
  ${l7}█████████▀${off}

LOGO
  fi
  printf '%s\n' "${dim}┌${off}  ${bold}DayOneKit setup${off}" "${dim}│${off}"
}

# A finished step.
step() {
  if [ "$fancy" -eq 1 ]; then printf '\r%s[K%s\n%s\n' "$esc" "${good}◇${off}  $1" "${dim}│${off}"; else printf '%s\n' "- $1"; fi
}

# The step in progress; the next step or progress call replaces it.
active() {
  if [ "$fancy" -eq 1 ]; then printf '\r%s[K%s' "$esc" "${accent}◆${off}  $1"; else printf '%s\n' "- $1"; fi
}

# A bar for $1 of $2 bytes.
progress() {
  if [ "$fancy" -eq 0 ]; then return; fi
  if [ "$2" -le 0 ]; then
    active "Downloading DayOneKit $version  ${dim}$(($1 / 1000000)) MB${off}"
    return
  fi
  full=$(($1 * 24 / $2))
  if [ "$full" -gt 24 ]; then full=24; fi
  bar_on='' bar_off='' i=0
  while [ "$i" -lt 24 ]; do
    if [ "$i" -lt "$full" ]; then bar_on="${bar_on}━"; else bar_off="${bar_off}━"; fi
    i=$((i + 1))
  done
  active "Downloading  ${accent}${bar_on}${off}${dim}${bar_off}${off}  $(($1 * 100 / $2))%  ${dim}$(($1 / 1000000)) of $(($2 / 1000000)) MB${off}"
}

fail() {
  if [ "$fancy" -eq 1 ]; then printf '\r%s[K%s\n%s\n' "$esc" "${bad}■${off}  $1" "${dim}└  Nothing in your project was changed.${off}" >&2; else printf 'Error: %s\nNothing in your project was changed.\n' "$1" >&2; fi
  exit 1
}

cancelled() {
  trap - INT TERM
  fail "Cancelled."
}

cleanup() {
  if [ -n "$download_pid" ]; then kill "$download_pid" 2>/dev/null || true; fi
  if [ -n "$tmp" ]; then rm -rf "$tmp"; fi
  if [ -n "$new" ]; then rm -f "$new"; fi
  if [ "$fancy" -eq 1 ]; then printf '%s[?25h' "$esc"; fi
}

# ---------- the work ----------

# Alpine and a few others use the musl C library. Its loader can also be installed beside glibc, so ask ldd first.
uses_musl() {
  if command -v ldd >/dev/null 2>&1; then
    case "$(ldd --version 2>&1 || true)" in *musl*) return 0 ;; *) return 1 ;; esac
  fi
  ls /lib/ld-musl-* >/dev/null 2>&1
}

find_system() {
  exe=''
  machine=$(uname -m)
  case "$machine" in
    x86_64 | amd64) arch=x64 ;;
    arm64 | aarch64) arch=arm64 ;;
    *) fail "There's no DayOneKit program for this processor ($machine). With Node.js, run: npx dayonekit" ;;
  esac
  case "$(uname -s)" in
    Darwin)
      # A terminal running under Rosetta reports x86_64 on Apple silicon.
      if [ "$arch" = x64 ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" = 1 ]; then arch=arm64; fi
      asset="darwin-$arch"
      if [ "$arch" = arm64 ]; then system_name="macOS on Apple silicon"; else system_name="macOS on Intel"; fi
      ;;
    Linux)
      asset="linux-$arch"
      system_name="Linux on $arch"
      if uses_musl; then asset="$asset-musl"; fi
      ;;
    MINGW* | MSYS* | CYGWIN*)
      if [ "$arch" != x64 ]; then fail "There's no DayOneKit program for Windows on $arch yet. With Node.js, run: npx dayonekit"; fi
      asset=windows-x64
      exe=.exe
      system_name="Windows"
      ;;
    *) fail "There's no DayOneKit program for $(uname -s). With Node.js, run: npx dayonekit" ;;
  esac
}

# Errors count, redirects are followed, a server that stops answering doesn't hang the install, and everything goes over
# HTTPS. Only a mirror whose own address isn't HTTPS is let off that.
curl_options="-fsSL --connect-timeout 20 --speed-limit 1000 --speed-time 30"
case "${DAYONEKIT_DOWNLOAD_URL:-https://}" in https://*) curl_options="$curl_options --proto =https --proto-redir =https --tlsv1.2" ;; esac

latest_version() {
  active "Looking for the latest version"
  # …/releases/latest redirects to …/releases/tag/v<version>.
  url=$(curl $curl_options -I -o /dev/null -w '%{url_effective}' "$REPO/releases/latest") || fail "Couldn't reach GitHub to find the latest version. Check your connection and try again."
  case "$url" in
    */tag/v*) version="${url##*/tag/v}" ;;
    *) fail "Couldn't find a DayOneKit release on GitHub. With Node.js, run: npx dayonekit" ;;
  esac
}

install_program() {
  from="${DAYONEKIT_DOWNLOAD_URL:-$REPO/releases/download/v$version}"
  file="dayonekit-$asset.gz"
  tmp=$(mktemp -d) || fail "Couldn't create a temporary folder."
  active "Downloading DayOneKit $version"
  if [ "$fancy" -eq 1 ]; then printf '%s[?25l' "$esc"; fi

  curl $curl_options -o "$tmp/SHA256SUMS" "$from/SHA256SUMS" 2> "$tmp/error" || fail "Couldn't download DayOneKit $version$(reason)"
  expected=$(awk -v file="$file" '$2 == file { print $1 }' "$tmp/SHA256SUMS")
  if [ -z "$expected" ]; then fail "DayOneKit $version has no program for this computer ($asset)."; fi

  total=$(curl $curl_options -I "$from/$file" 2>/dev/null | tr -d '\r' | awk 'tolower($1) == "content-length:" { size = $2 } END { print size + 0 }') || total=0
  : > "$tmp/$file"
  curl $curl_options -o "$tmp/$file" "$from/$file" 2> "$tmp/error" &
  download_pid=$!
  while kill -0 "$download_pid" 2>/dev/null; do
    progress "$(($(wc -c < "$tmp/$file")))" "$total"
    sleep 0.1 2>/dev/null || sleep 1
  done
  if ! wait "$download_pid"; then
    download_pid=""
    fail "The download didn't finish$(reason)"
  fi
  download_pid=""
  size=$(($(wc -c < "$tmp/$file")))

  actual=$(sha256 "$tmp/$file")
  if [ "$actual" != "$expected" ]; then fail "The download doesn't match its published checksum, so it wasn't used. Try again; if it keeps happening, please report it: $REPO/issues"; fi
  step "Downloaded DayOneKit $version  ${dim}$((size / 1000000)) MB, checksum matches${off}"

  mkdir -p "$home/bin" || fail "Couldn't create $home/bin."
  # Unpacked and tried beside its final place, then moved: a working copy is only ever replaced by one that starts.
  new="$program.new$$$exe"
  if ! gzip -dc "$tmp/$file" 2> "$tmp/error" > "$new" || ! chmod 755 "$new"; then fail "Couldn't write to $home/bin$(reason)"; fi
  if ! "$new" --version > /dev/null 2> "$tmp/error"; then
    case "$asset" in *musl) hint=" (On Alpine, run this first: apk add libstdc++)" ;; *) hint="" ;; esac
    fail "DayOneKit $version doesn't start on this computer$(reason)$hint"
  fi
  mv -f "$new" "$program$exe" || fail "Couldn't write $program$exe."
  new=""
}

# The first thing the last command said about its failure, to follow a message: ": curl: (22) … 404".
reason() {
  said=$(sed -n '/./{p;q;}' "$tmp/error" 2>/dev/null || true)
  if [ -n "$said" ]; then printf ': %s' "$said"; else printf '.'; fi
}

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d' ' -f1
  elif command -v openssl >/dev/null 2>&1; then
    openssl dgst -sha256 "$1" | sed 's/^.* //'
  else
    fail "Can't check the download: this computer has no sha256sum, shasum or openssl."
  fi
}

# A `dayonekit` command, only where a personal folder for programs is already on the PATH and the name is free.
link_program() {
  run_as="$program$exe"
  links="$HOME/.local/bin"
  case ":$PATH:" in *":$links:"*) ;; *) return 0 ;; esac
  if [ -n "$exe" ] || [ ! -d "$links" ]; then return 0; fi
  if [ -L "$links/dayonekit" ] && [ "$(readlink "$links/dayonekit")" = "$program" ]; then
    run_as=dayonekit
  elif [ ! -e "$links/dayonekit" ] && [ ! -L "$links/dayonekit" ] && ln -s "$program" "$links/dayonekit" 2>/dev/null; then
    run_as=dayonekit
  fi
}

start_setup() {
  if [ ! -t 1 ] || ! (: < /dev/tty) 2>/dev/null; then
    if [ "$#" -eq 0 ]; then
      step "Ready. In your project's folder, run: $run_as"
      return 0
    fi
    cleanup
    exec "$program$exe" "$@"
  fi
  # This script arrives on stdin, so the setup reads the keyboard from the terminal itself.
  terminal=/dev/tty
  if [ "$(uname -s)" = Darwin ]; then
    # macOS can't wait for input on /dev/tty, only on the terminal's own device.
    device="/dev/$(ps -o tty= -p $$ | tr -d ' ')"
    if [ -c "$device" ]; then terminal="$device"; fi
  fi
  cleanup
  if [ "$fancy" -eq 1 ]; then DAYONEKIT_INTRO=shown; export DAYONEKIT_INTRO; fi
  exec "$program$exe" "$@" < "$terminal"
}

main "$@"
exit
}
