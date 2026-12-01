@echo off
title Handwriting Verification System - Stop Server
color 0C
echo ========================================================
echo   Stopping Handwriting Verification Server on Port 5001...
echo ========================================================
echo.

for /f "tokens=5" %%a in ('netstat -ano -p tcp ^| findstr /r ":5001\>"') do (
    if not "%%a"=="0" taskkill /f /pid %%a >nul 2>&1
)

echo [OK] Handwriting Verification Server stopped successfully!
ping 127.0.0.1 -n 2 >nul
exit /b 0
