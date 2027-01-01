@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   GameTracker PC v8.4.0 - Build GameTracker.exe
echo ============================================

if not exist "web\app.html" (
    echo ERROR: web\app.html is missing! Please make sure the archive was extracted completely.
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo [0/4] Creating local virtual environment (.venv)...
    python -m venv .venv
    if errorlevel 1 (
        echo ERROR: Python 3.10+ was not found. Please check that "Add Python to PATH" is enabled.
        pause
        exit /b 1
    )
    ".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 (
        echo ERROR: Failed to install dependencies from requirements.txt.
        pause
        exit /b 1
    )
    copy /y "requirements.txt" ".venv\.req_stamp.txt" >nul
)

echo [1/4] Installing / checking PyInstaller (6.x)...
".venv\Scripts\python.exe" -m pip install "pyinstaller>=6.0,<7.0" --quiet
if errorlevel 1 (
    echo ERROR: Could not install PyInstaller.
    pause
    exit /b 1
)

set ICON_ARG=
if exist "web\icon.png" (
    echo [2/4] Generating app icon from web\icon.png...
    ".venv\Scripts\python.exe" -c "from PIL import Image; Image.open('web/icon.png').save('web/icon.ico', sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])"
    if exist "web\icon.ico" set ICON_ARG=--icon=web\icon.ico
) else if exist "web\icon.ico" (
    set ICON_ARG=--icon=web\icon.ico
) else (
    echo [2/4] No web\icon.png found - using default icon.
)

echo [3/4] Writing Windows version metadata...
if not exist "build" mkdir build
(
echo VSVersionInfo^(
echo   ffi=FixedFileInfo^(
echo     filevers=^(8, 4, 0, 0^),
echo     prodvers=^(8, 4, 0, 0^),
echo     mask=0x3f,
echo     flags=0x0,
echo     OS=0x40004,
echo     fileType=0x1,
echo     subtype=0x0,
echo     date=^(0, 0^)
echo   ^),
echo   kids=[
echo     StringFileInfo^([
echo       StringTable^(
echo         '040904B0',
echo         [
echo           StringStruct^('CompanyName', 'GameTracker PC ^(Open Source^)'^),
echo           StringStruct^('FileDescription', 'GameTracker PC - Local Game Library ^& Playtime Tracker'^),
echo           StringStruct^('FileVersion', '8.4.0.0'^),
echo           StringStruct^('InternalName', 'GameTracker'^),
echo           StringStruct^('LegalCopyright', 'MIT License'^),
echo           StringStruct^('OriginalFilename', 'GameTracker.exe'^),
echo           StringStruct^('ProductName', 'GameTracker PC'^),
echo           StringStruct^('ProductVersion', '8.4.0.0'^)
echo         ]
echo       ^)
echo     ]^),
echo     VarFileInfo^([VarStruct^('Translation', [1033, 1200]^)]^)
echo   ]
echo ^)
) > "build\version_info.txt"

echo [4/4] Building standalone dist\GameTracker.exe (no UPX)...
".venv\Scripts\python.exe" -m PyInstaller --noconfirm --clean --onefile --windowed --noupx --name "GameTracker" --version-file "build\version_info.txt" %ICON_ARG% --collect-all webview --collect-all howlongtobeatpy --hidden-import=pystray._win32 --hidden-import=qrcode.image.svg --hidden-import=howlongtobeatpy --add-data "web;web" main.py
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
