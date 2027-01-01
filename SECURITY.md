# Security Policy & Zero-Trust Guide — GameTracker PC

GameTracker PC is an independent, open-source, local-first Windows desktop application. It is designed so that even skeptical users or beginners can verify every file before running it.

## What This App Does NOT Touch
- **No browser cookies or passwords:** Never reads browser profiles, saved logins, or session tokens.
- **No savegame tampering:** Does not modify or inject into your game save files.
- **No background uploads or telemetry:** No analytics SDKs, no ad networks, no account servers, and no silent cloud syncing.
- **No keylogger:** Does not hook or record keystrokes.

## How Playtime Tracking Works (`psutil`)
Automatic tracking uses a standard local process-list check (similar to opening Windows Task Manager and checking whether a game's `.exe` name is currently running). It does not take screenshots without your trigger and does not transmit process lists over the network.

## Portable Behavior & Offline Use
- **Folder moves / portable use:** `GameTracker.exe` does not require a traditional installer or registry changes; you can keep it in its folder and move it cleanly.
- **Offline testing:** After launch, core tracking, local stats, and the write-protected Demo Mode (`Demo`) work offline. Optional network lookups only happen when you explicitly trigger metadata/HLTB actions.
- **JSON backups:** Your library and sessions live in local JSON files. Copy those JSON files whenever you back up, reinstall, or switch folders.

## SmartScreen & Unsigned Builds
Hobby releases built with PyInstaller are typically unsigned because code-signing certificates are expensive. Windows SmartScreen may show a blue *"Windows protected your PC"* prompt for an unknown publisher — that indicates an unrecognized binary, not automatically a confirmed virus.

## How to Verify Before Running
1. **Check SHA-256 hashes:** Download `SHA256SUMS.txt` from the GitHub Release and verify in `cmd`:
   ```bat
   certutil -hashfile "%USERPROFILE%\Downloads\GameTracker.exe" SHA256
   ```
2. **Scan independently:** Optionally upload the release asset to VirusTotal or test first inside Windows Sandbox / a VM with `Demo` enabled.
3. **Zero-trust build:** Read the `.py`, `.js`, and `.css` source files directly on GitHub, download the source ZIP, and compile locally via `build_exe.bat` (Python 3.10+ required only for building from source).

## Reporting Security Issues
If you discover a vulnerability or privacy issue, please open a GitHub Issue with minimal reproducible details (or contact the maintainer via GitHub) without sharing sensitive personal data.