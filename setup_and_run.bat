@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   GameTracker PC - All-in-One Setup ^& Run
echo ============================================

set NEED_INSTALL=0
if not exist ".venv\Scripts\python.exe" (
    echo [1/3] Creating virtual Python environment...
    python -m venv .venv
    if errorlevel 1 (
        echo ERROR: Python was not found. Please check that "Add Python to PATH" is enabled.
        pause
        exit /b 1
    )
    set NEED_INSTALL=1
)

if "%NEED_INSTALL%"=="0" (
    if not exist ".venv\.req_stamp.txt" (
        set NEED_INSTALL=1
    ) else (
        fc /b "requirements.txt" ".venv\.req_stamp.txt" >nul 2>&1
        if errorlevel 1 set NEED_INSTALL=1
    )
)

if "%NEED_INSTALL%"=="1" (
    echo [2/3] Installing / updating dependencies...
    ".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 (
        echo ERROR: Failed to install dependencies.
        pause
        exit /b 1
    )
    copy /y "requirements.txt" ".venv\.req_stamp.txt" >nul
) else (
    echo [2/3] Dependencies already up to date.
)

echo [3/3] Launching GameTracker PC (All-in-One)...
".venv\Scripts\python.exe" main.py
if errorlevel 1 pause
