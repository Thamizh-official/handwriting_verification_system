@echo off
title VeriSign AI - Handwriting Verification [Port 5001]
color 0B
cd /d "%~dp0"
set "PORT=5001"

echo ==========================================================
echo    VERISIGN AI: HANDWRITING VERIFICATION SYSTEM
echo ==========================================================
echo.

set "PYTHON_EXE="

:: 1. Check embedded portable Python
if exist "%~dp0portable_python\python.exe" (
    set "PYTHON_EXE=%~dp0portable_python\python.exe"
    echo [OK] Using Embedded Portable Python...
    goto :START_SERVER
)

:: 2. Check system Python
where python >nul 2>nul
if %errorlevel% equ 0 (
    set "PYTHON_EXE=python"
    echo [OK] Using System Python...
    goto :START_SERVER
)

:: 3. Check py launcher
where py >nul 2>nul
if %errorlevel% equ 0 (
    set "PYTHON_EXE=py"
    echo [OK] Using Py Launcher...
    goto :START_SERVER
)

echo [ERROR] Python environment not found!
echo Please make sure 'portable_python' folder is inside this directory.
echo.
pause
exit /b 1

:START_SERVER
echo [OK] Starting Handwriting Verification Server on http://127.0.0.1:5001 ...
echo [OK] Web Browser will automatically open in 3 seconds...
echo.
echo ==========================================================
echo  IMPORTANT: DO NOT CLOSE THIS BLACK WINDOW!
echo  (The web app runs inside this window. You can minimize it.)
echo ==========================================================
echo.

:: Automatically open browser after 3 seconds
start "" cmd /c "ping 127.0.0.1 -n 4 >nul && start http://127.0.0.1:5001"

:: Run Server
"%PYTHON_EXE%" app.py

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Server stopped with error code %errorlevel%.
    pause
)
