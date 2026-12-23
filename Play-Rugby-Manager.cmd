@echo off
setlocal
pushd "%~dp0" || exit /b 1
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||major===22&&minor>=13?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/ and try again.
  goto failed
)
if not exist "node_modules\.bin\electron.cmd" goto install
if not exist "node_modules\.bin\vite.cmd" goto install
fc /b package-lock.json node_modules\.rugby-installed.lock >nul 2>&1
if not errorlevel 1 goto launch
:install
echo Installing Rugby Manager dependencies. Internet access is required on first launch.
call npm ci --include=dev
if errorlevel 1 goto failed
copy /y package-lock.json node_modules\.rugby-installed.lock >nul
:launch
echo Opening Rugby Manager. F11 toggles fullscreen. Ctrl+, opens desktop settings.
call npm run desktop
if errorlevel 1 goto failed
popd
exit /b 0
:failed
echo Rugby Manager could not start. Check the message above.
popd
pause
exit /b 1
