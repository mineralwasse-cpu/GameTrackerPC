@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   GameTracker PC - Build GameTracker.exe
echo ============================================

if not exist ".venv\Scripts\python.exe" (
    echo ERROR: Please run setup_and_run.bat once first to set up .venv.
    pause
    exit /b 1
)

if not exist "web\app.html" (
    echo ERROR: web\app.html is missing! Please make sure the archive was extracted completely.
    pause
    exit /b 1
)

echo [1/3] Installing / checking PyInstaller...
".venv\Scripts\python.exe" -m pip install --upgrade pyinstaller --quiet
if errorlevel 1 (
    echo ERROR: Could not install PyInstaller.
    pause
    exit /b 1
)

set ICON_ARG=
if exist "web\icon.png" (
    echo [2/3] Generating app icon from web\icon.png...
    ".venv\Scripts\python.exe" -c "from PIL import Image; Image.open('web/icon.png').save('web/icon.ico', sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])"
    if exist "web\icon.ico" set ICON_ARG=--icon=web\icon.ico
) else (
    echo [2/3] No web\icon.png found - using default icon.
)

echo [3/3] Building standalone dist\GameTracker.exe ...
".venv\Scripts\python.exe" -m PyInstaller --noconfirm --clean --onefile --windowed --name "GameTracker" %ICON_ARG% --collect-all webview --collect-all howlongtobeatpy --hidden-import=pystray._win32 --hidden-import=qrcode.image.svg --hidden-import=howlongtobeatpy --add-data "web;web" main.py
if errorlevel 1 (
    echo ERROR: Build failed.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   DONE! Your standalone app is ready at:
echo   %cd%\dist\GameTracker.exe
echo ============================================
pause
