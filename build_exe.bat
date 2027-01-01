@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   GameTracker PC v8.5.1 - Build GameTracker.exe
echo ============================================

if not exist "web\app.html" (
    echo ERROR: web\app.html is missing! Please make sure the archive was extracted completely.
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo [0/4] Creating local virtual environment .venv ...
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

echo [1/4] Installing / checking PyInstaller 6.x ...
".venv\Scripts\python.exe" -m pip install "pyinstaller>=6.0,<7.0" --quiet
if errorlevel 1 (
    echo ERROR: Could not install PyInstaller.
    pause
    exit /b 1
)

set ICON_ARG=
if exist "web\icon.png" (
    echo [2/4] Generating app icon from web\icon.png ...
    ".venv\Scripts\python.exe" -c "from PIL import Image; Image.open('web/icon.png').save('web/icon.ico', sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])"
    if exist "web\icon.ico" set ICON_ARG=--icon=web\icon.ico
) else if exist "web\icon.ico" (
    set ICON_ARG=--icon=web\icon.ico
) else (
    echo [2/4] No web\icon.png found - using default icon.
)

echo [3/4] Writing Windows version metadata ...
if not exist "build" mkdir build
".venv\Scripts\python.exe" -c "from pathlib import Path; q=chr(39); pairs=[('CompanyName','GameTracker PC (Open Source)'),('FileDescription','GameTracker PC - Local Game Library & Playtime Tracker'),('FileVersion','8.5.1.0'),('InternalName','GameTracker'),('LegalCopyright','MIT License'),('OriginalFilename','GameTracker.exe'),('ProductName','GameTracker PC'),('ProductVersion','8.5.1.0')]; st=','.join(f'StringStruct({q}{k}{q},{q}{v}{q})' for k,v in pairs); txt=f'VSVersionInfo(ffi=FixedFileInfo(filevers=(8,5,1,0),prodvers=(8,5,1,0),mask=0x3f,flags=0x0,OS=0x40004,fileType=0x1,subtype=0x0,date=(0,0)),kids=[StringFileInfo([StringTable({q}040904B0{q},[{st}])]),VarFileInfo([VarStruct({q}Translation{q},[1033,1200])])])\n'; Path('build/version_info.txt').write_text(txt,encoding='utf-8')"
if errorlevel 1 (
    echo ERROR: Could not generate build\version_info.txt.
    pause
    exit /b 1
)

echo [4/4] Building standalone dist\GameTracker.exe without UPX ...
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
