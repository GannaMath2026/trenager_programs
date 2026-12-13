@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 goto codex
set "OGE_NODE=node.exe"
goto launch

:codex
set "OGE_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%OGE_NODE%" goto missing

:launch
"%OGE_NODE%" "start.cjs" --open
set "OGE_EXIT=%errorlevel%"
popd
if not "%OGE_EXIT%"=="0" pause
exit /b %OGE_EXIT%

:missing
echo Node.js is required. Then run this file again.
popd
pause
exit /b 1
