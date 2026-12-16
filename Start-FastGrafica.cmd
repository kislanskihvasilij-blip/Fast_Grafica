@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24.14 or newer.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm ci
  if errorlevel 1 goto failed
)
call npm run build
if errorlevel 1 goto failed
echo Open the local URL printed below. Press Ctrl+C to stop.
call npm start
if errorlevel 1 goto failed
exit /b
:failed
echo Fast Grafica could not start. Check the message above.
pause
exit /b 1
