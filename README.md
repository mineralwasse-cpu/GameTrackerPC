# GameTracker PC (v8.3.4)

A fast, local-first Windows desktop app for organizing your PC & console game collection across launchers (Steam, PlayStation, Nintendo, Epic Games, GOG, Battle.net, Xbox, and more).

> **AI Disclosure:** This project was built with AI assistance. Architecture, UI iterations, backend code, documentation, and the custom Rado crest were developed and audited collaboratively with AI.

## What It Does
- **Unified Library & Backlog:** Track playtime, prices, purchase dates, ratings, genres, notes, checklists, and HowLongToBeat times in one clean Glass UI.
- **Automatic PC Tracking & Screenshots:** Detects running game executables automatically, logs play sessions in the background, and organizes `Win+Shift+S` screenshots per game.
- **Stats, Analytics & GOTY:** Activity heatmaps, time-of-day trends, cost-per-hour stats, Backlog time/value forecasts, Year-in-Review (*Wrapped* PNG), and personal GOTY lists.
- **Backlog Casino:** Built-in Wheel, Slots, Mystery Cards, Battle Royale, and 3D Dice to pick what to play next.
- **Safe Global Demo Mode:** Click **🧪 Demo** in the bottom-right status bar to explore a fully populated sample library and analytics sandbox without touching your real database.
- **100% Local & Portable:** All data stays on your PC as plain JSON and image files, with optional 1:1 Web-JSON export, CSV/HTML export, and local Wi-Fi QR transfer.

## How to Verify It’s Safe
- **100% Readable Source Code:** Every backend file (`main.py`, `core/*.py`) and UI file (`web/*`) is plain text — no obfuscated binaries, encrypted loaders, or hidden scripts.
- **Local-First & Zero Telemetry:** No account, no cloud login, and no background tracking servers. Network requests only happen when you explicitly trigger a cover/HLTB lookup or open an external link.
- **Run from Source or Build Your Own EXE:** Instead of trusting any pre-compiled binary, you can run the Python source directly (`setup_and_run.bat`) or compile your own `GameTracker.exe` locally with `build_exe.bat` (PyInstaller).
- **Why Windows SmartScreen / Defender May Warn:** Locally built PyInstaller `.exe` files are not code-signed, which commonly triggers an *"Unknown publisher"* prompt on Windows. You can verify any built `.exe` by checking its SHA-256 hash (`certutil -hashfile dist\GameTracker.exe SHA256`) or scanning it on [VirusTotal](https://www.virustotal.com/).

## How to Run It

### Option 1: Run Directly with Python *(Recommended & Easiest to Audit)*
1. Install **Python 3.10+** from [python.org](https://www.python.org/downloads/) (check **"Add Python to PATH"** during installation).
2. Extract the archive and double-click **`setup_and_run.bat`**.
3. The script creates a local `.venv`, installs dependencies from `requirements.txt`, and launches GameTracker PC.

### Option 2: Build a Standalone `GameTracker.exe`
1. Make sure Python 3.10+ is installed, then double-click **`build_exe.bat`**.
2. Launch **`dist\GameTracker.exe`**.

### Updating Without Losing Data
1. Close the running app (**`✕`** or **`⏻ Quit`**).
2. Extract the new version over your existing project folder.
3. Run **`setup_and_run.bat`** (or rebuild with **`build_exe.bat`**). Your database (`%LOCALAPPDATA%\GameTracker` or portable `GameTrackerData\`), covers, screenshots, and backups stay completely intact.

## License
MIT License — see [`LICENSE`](LICENSE).
