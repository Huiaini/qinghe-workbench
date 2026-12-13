@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\app.js" (
  if not exist "node_modules\esbuild" (
    call npm ci
    if errorlevel 1 goto problem
  )
  call npm run build
  if errorlevel 1 goto problem
)
node server/index.js --open
if errorlevel 1 goto problem
exit /b 0
:problem
echo Check Node.js 24 and whether the workstation is already running.
pause
exit /b 1
