@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 goto codex
node.exe "%~dp0start.cjs" --open
goto end

:codex
set "CABINET_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%CABINET_NODE%" goto missing
"%CABINET_NODE%" "%~dp0start.cjs" --open
goto end

:missing
echo Node.js is required. Then run this file again.

:end
if errorlevel 1 pause

