@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 from https://nodejs.org then reopen this file.
 pause
 exit /b 1
)
node play.mjs
pause
