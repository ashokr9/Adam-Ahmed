@echo off
cd /d "%~dp0"
title TBC AI - Close to stop
node -e "if(parseInt(process.versions.node)<24)process.exit(1);require('node:sqlite')" 2>nul
if errorlevel 1 (
 echo Please install Node.js 24 or later from https://nodejs.org then double-click again.
 pause
 exit /b 1
)
echo Starting TBC AI...
node server.mjs --launch
if errorlevel 1 (
 echo Check local\startup.log. Check folder permissions and close other TBC AI windows.
 pause
)

