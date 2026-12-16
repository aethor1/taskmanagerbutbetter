@echo off
setlocal EnableExtensions
rem Argus development launcher. Run "start.bat help" for the list of commands.
rem Messages are in English.
cd /d "%~dp0"
title Argus development
rem The exit code. Not RC: child processes inherit it, and Cargo build scripts
rem (embed-resource) take RC as the path of the resource compiler.
set "EXITCODE=0"

set "ACTION=%~1"
if "%ACTION%"=="" set "ACTION=dev"
if /i "%ACTION%"=="help" goto :help
if /i "%ACTION%"=="-h" goto :help
if /i "%ACTION%"=="/?" goto :help

where pnpm >nul 2>nul || (echo [error] pnpm not found. Install Node.js, then run npm install -g pnpm. & goto :fail)
where cargo >nul 2>nul || (echo [error] cargo not found. Install Rust from https://rustup.rs first. & goto :fail)

if not exist "node_modules\.pnpm" (
  echo [setup] First run: installing the development tools...
  call pnpm install --frozen-lockfile || goto :fail
)

if /i "%ACTION%"=="dev" goto :dev
if /i "%ACTION%"=="check" goto :check
if /i "%ACTION%"=="build" goto :build
if /i "%ACTION%"=="clean" goto :clean
echo [error] Unknown command: %ACTION%
echo.
set "EXITCODE=2"
goto :help

:dev
set "RUST_BACKTRACE=1"
call pnpm app %2 %3 %4 %5 %6 %7 %8 %9
set "EXITCODE=%errorlevel%"
goto :quit

:check
call pnpm check || (echo. & echo [failed] Some checks did not pass; see the output above. & goto :fail)
echo.
echo [passed] Locale, script tests, Rust tests, rustfmt and Clippy all passed.
goto :quit

:build
if /i "%~2"=="installer" (
  call pnpm bundle || goto :fail
  echo.
  echo [done] The installer is in target\release\bundle\nsis
) else (
  call pnpm build || goto :fail
  echo.
  echo [done] target\release\argus.exe
)
goto :quit

:clean
if /i "%~2"=="all" (cargo clean) else (cargo clean -p argus)
if errorlevel 1 goto :fail
goto :quit

:help
echo Usage: start.bat [command]
echo.
echo   dev              Default. Starts the native GPUI build and rebuilds it after changes
echo   check            Locale checks, script and Rust tests, rustfmt, Clippy
echo   build            Release build: target\release\argus.exe
echo   build installer  Release build and the NSIS installer
echo   clean            Removes the application's build output, keeps the dependency cache
echo   clean all        Clears the whole Rust build cache; dependencies are rebuilt next time
echo.
echo The development build has its own identifier and settings and runs beside an installed Argus.
goto :quit

:fail
set "EXITCODE=1"
rem Keep the window open when launched by double-click so the error stays readable.
echo %cmdcmdline% | find /i "%~nx0" >nul && (echo. & pause)

:quit
exit /b %EXITCODE%
