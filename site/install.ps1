# DayOneKit installer for PowerShell on Windows: https://github.com/vishalguptax/dayonekit
#
#   irm https://dayonekit.vishalg.in/install.ps1 | iex
#
# What it does: downloads the DayOneKit program for Windows from its GitHub release, checks its SHA-256, puts it in
# .dayonekit\bin in your user folder and starts the setup in the current folder. It needs no Node.js and no
# administrator rights, and doesn't change your PATH. The setup shows every change and writes nothing until you say yes.
#
# With options for the setup:
#   & ([scriptblock]::Create((irm https://dayonekit.vishalg.in/install.ps1))) --target . --preset recommended --yes
# Settings: $env:DAYONEKIT_VERSION (a version, instead of the latest), $env:DAYONEKIT_HOME (instead of ~\.dayonekit),
#           $env:DAYONEKIT_DOWNLOAD_URL (a web folder with the release files, for a mirror).
# To remove the program: Remove-Item -Recurse ~\.dayonekit

# One block, so a download cut off halfway is a syntax error and runs nothing. Windows PowerShell 5.1 reads a file
# without a byte order mark as ANSI: keep this file ASCII.
& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue' # the progress bar makes Windows PowerShell download many times slower
  $repo = 'https://github.com/vishalguptax/dayonekit'

  # The logo of install.sh and the setup, in letters because this file is ASCII: # is a full block, ^ an upper half, _ a lower half.
  $logo = '#########_   ', '###^^   ###_ ', '##  _   #####', '#####   #####', '#####   #####', '#####   ###^ ', '#########^   '
  $shades = '138;172;255', '120;159;255', '103;147;255', '87;134;250', '72;121;243', '58;108;235', '45;95;226'
  $esc = [char]27
  $fancy = -not [Console]::IsOutputRedirected -and -not $env:CI -and $Host.UI.SupportsVirtualTerminal
  $color = $fancy -and $null -eq $env:NO_COLOR

  function Add-Color($code, $text) { if ($color) { "$esc[${code}m$text$esc[0m" } else { $text } }

  function Write-Logo {
    if (-not $fancy) { Write-Host 'DayOneKit installer'; return }
    $bar = Add-Color '2' ([string][char]0x2502)
    if ($Host.UI.RawUI.WindowSize.Width -ge 65) {
      $beside = @{ 2 = (Add-Color '1' 'DayOneKit'); 3 = 'One shared setup for every AI coding agent'; 5 = (Add-Color '2' 'Rules, skills, agents and real checks, in any project') }
      Write-Host ''
      for ($i = 0; $i -lt $logo.Count; $i++) {
        $row = $logo[$i].Replace('#', [string][char]0x2588).Replace('^', [string][char]0x2580).Replace('_', [string][char]0x2584)
        Write-Host "  $(Add-Color "38;2;$($shades[$i])" $row)    $($beside[$i])"
      }
      Write-Host ''
    }
    Write-Host "$(Add-Color '2' ([string][char]0x250C))  $(Add-Color '1' 'DayOneKit setup')"
    Write-Host $bar
  }

  function Write-Step($text) {
    if (-not $fancy) { Write-Host "- $text"; return }
    Write-Host "$(Add-Color '38;2;52;190;120' ([string][char]0x25C7))  $text"
    Write-Host (Add-Color '2' ([string][char]0x2502))
  }
  # Not "exit": under iex that would close the person's window.
  function Stop-Install($text) { throw "$text Nothing in your project was changed." }

  # Asks for $url and returns the address it ended at. What starts on HTTPS must end there.
  function Get-Web($url, $file) {
    $options = @{ Uri = $url; UseBasicParsing = $true; TimeoutSec = 600 }
    if ($file) { $options.OutFile = $file; $options.PassThru = $true } else { $options.Method = 'Head' }
    $response = (Invoke-WebRequest @options).BaseResponse
    $end = if ($response.ResponseUri) { $response.ResponseUri } else { $response.RequestMessage.RequestUri }
    if ("$url" -like 'https://*' -and $end.Scheme -ne 'https') { throw "$url led to an address without HTTPS." }
    $end.AbsoluteUri
  }

  # What a program answers to --version, or nothing when it doesn't start.
  function Get-ProgramVersion($path) {
    try { $said = & $path --version 2>$null; if ($LASTEXITCODE -eq 0) { "$said".Trim() } } catch { }
  }

  if ([Environment]::OSVersion.Platform -ne 'Win32NT') { Stop-Install 'This script is for Windows. On macOS and Linux, use install.sh.' }
  # A 32-bit PowerShell on 64-bit Windows says x86, and names the real processor in the second variable.
  $machine = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
  if ($machine -ne 'AMD64') { Stop-Install "There's no DayOneKit program for Windows on this processor ($machine) yet. With Node.js, run: npx dayonekit." }
  Write-Logo

  $tls = [Net.ServicePointManager]::SecurityProtocol
  $temp = $null
  $new = $null
  try {
    # Older Windows PowerShell doesn't offer TLS 1.2 by itself; 0 means the system chooses.
    if ($tls -ne 0) { [Net.ServicePointManager]::SecurityProtocol = $tls -bor [Net.SecurityProtocolType]::Tls12 }

    $version = "$env:DAYONEKIT_VERSION" -replace '^v', ''
    if (-not $version) {
      Write-Step 'Looking for the latest version'
      # .../releases/latest redirects to .../releases/tag/v<version>.
      try { $latest = Get-Web "$repo/releases/latest" } catch { Stop-Install "Couldn't reach GitHub to find the latest version: $($_.Exception.Message)" }
      if ($latest -notmatch '/tag/v([^/]+)$') { Stop-Install "Couldn't find a DayOneKit release on GitHub. With Node.js, run: npx dayonekit." }
      $version = $Matches[1]
    }
    if ($version -notmatch '\A[0-9A-Za-z.-]+\z') { Stop-Install "`"$version`" isn't a version number." }

    $folder = if ($env:DAYONEKIT_HOME) { $env:DAYONEKIT_HOME } else { Join-Path $env:USERPROFILE '.dayonekit' }
    $bin = Join-Path $folder 'bin'
    $program = Join-Path $bin 'dayonekit.exe'

    if ((Test-Path -LiteralPath $program) -and (Get-ProgramVersion $program) -eq $version) {
      Write-Step "DayOneKit $version is already on this computer"
    } else {
      $from = if ($env:DAYONEKIT_DOWNLOAD_URL) { $env:DAYONEKIT_DOWNLOAD_URL } else { "$repo/releases/download/v$version" }
      $name = 'dayonekit-windows-x64.gz'
      $temp = Join-Path ([IO.Path]::GetTempPath()) "dayonekit-$([Guid]::NewGuid())"
      New-Item -ItemType Directory -Path $temp | Out-Null
      $sums = Join-Path $temp 'SHA256SUMS'
      $packed = Join-Path $temp $name
      Write-Step "Downloading DayOneKit $version (about 50 MB)"
      try {
        Get-Web "$from/SHA256SUMS" $sums | Out-Null
        Get-Web "$from/$name" $packed | Out-Null
      } catch { Stop-Install "Couldn't download DayOneKit ${version}: $($_.Exception.Message)" }

      $line = @(Get-Content -LiteralPath $sums | Where-Object { ($_ -split '\s+')[1] -eq $name })
      if ($line.Count -ne 1) { Stop-Install "DayOneKit $version has no program for this computer (windows-x64)." }
      if ((Get-FileHash -LiteralPath $packed -Algorithm SHA256).Hash -ne ($line[0] -split '\s+')[0]) {
        Stop-Install "The download doesn't match its published checksum, so it wasn't used. Try again; if it keeps happening, please report it: $repo/issues."
      }
      Write-Step 'Downloaded, checksum matches'

      # Unpacked and tried beside its final place, then moved: a working copy is only ever replaced by one that starts.
      New-Item -ItemType Directory -Force -Path $bin | Out-Null
      $new = Join-Path $bin "dayonekit.new$PID.exe"
      $source = [IO.File]::OpenRead($packed)
      try {
        $unzip = New-Object IO.Compression.GZipStream($source, [IO.Compression.CompressionMode]::Decompress)
        $out = [IO.File]::Create($new)
        try { $unzip.CopyTo($out) } finally { $out.Dispose() }
      } finally { $source.Dispose() }
      if (-not (Get-ProgramVersion $new)) { Stop-Install "DayOneKit $version doesn't start on this computer." }
      try { Move-Item -LiteralPath $new -Destination $program -Force } catch { Stop-Install "Couldn't replace $program. If DayOneKit is running, close it and try again." }
    }
  } finally {
    [Net.ServicePointManager]::SecurityProtocol = $tls
    foreach ($left in @($temp, $new)) { if ($left -and (Test-Path -LiteralPath $left)) { Remove-Item -LiteralPath $left -Recurse -Force } }
  }

  if (-not (Get-Command git, sh -ErrorAction SilentlyContinue)) {
    Write-Step 'The checks, and the hooks on a computer without Node.js, also need Git for Windows: https://git-scm.com/download/win'
  }
  if ($args.Count -eq 0 -and ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected)) {
    Write-Step "Ready. In your project's folder, run: & `"$program`""
    return
  }
  # The setup leaves out its own logo then. Under iex this is the person's own session, so put it back.
  $intro = $env:DAYONEKIT_INTRO
  if ($fancy) { $env:DAYONEKIT_INTRO = 'shown' }
  try { & $program @args } finally { $env:DAYONEKIT_INTRO = $intro }
} @args
