@echo off
setlocal
pushd "%~dp0" || exit /b 1
call node check-config.cjs "%~1"
if errorlevel 1 goto failed
where firebase >nul 2>nul
if errorlevel 1 (
  echo Firebase CLI not found. Run npm install -g firebase-tools and firebase login.
  goto failed
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm not found. Install Node.js 22 with npm.
  goto failed
)
call node build.cjs
if errorlevel 1 goto failed
call node build-native.cjs
if errorlevel 1 goto failed
if exist functions\package-lock.json (
  call npm ci --prefix functions
) else (
  call npm install --prefix functions
)
if errorlevel 1 goto failed
call firebase deploy --project "%~1" --only functions:part1,firestore:rules,hosting
if errorlevel 1 goto failed
popd
exit /b 0

:failed
popd
exit /b 1
