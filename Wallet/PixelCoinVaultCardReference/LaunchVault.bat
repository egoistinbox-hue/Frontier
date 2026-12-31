@echo off
cd /d "%~dp0"
if not exist "node_modules\three" (
    echo Installing Three.js dependency...
    call npm install --no-audit --no-fund
)
start "" "http://localhost:4180"
node LaunchVault.mjs
