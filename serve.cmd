@echo off
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo.
  echo Python was not found on PATH.
  echo Install Python 3 or run any static file server in this folder instead.
  echo.
  pause
  exit /b 1
)

echo.
echo   Focus Cafe is starting at http://127.0.0.1:8123
echo   Leave this window open while you use the room. Ctrl+C to stop.
echo.

start "" "http://127.0.0.1:8123/"
python -m http.server 8123 --bind 127.0.0.1
