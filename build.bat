@echo off
rem ==========================================================================
rem  eMarkdown - build script (Windows 10/11 x64)
rem
rem  Requirements on the BUILD machine (internet needed only the first time):
rem    - Node.js 20 LTS or later   https://nodejs.org/
rem    - .NET SDK 8 or later       https://dotnet.microsoft.com/download
rem  The .NET Framework 4.8 runtime and WebView2 runtime are already part of
rem  Windows 10/11, so end users do not need to install anything.
rem
rem  Usage:
rem    build.bat           build (reuses node_modules if present)
rem    build.bat clean     delete node_modules/build/dist and rebuild
rem    build.bat nopause   do not wait for a key at the end (CI)
rem
rem  Output:
rem    dist\eMarkdown\                     app folder (portable)
rem    dist\eMarkdown_x64_v<version>.zip   package to distribute
rem ==========================================================================
setlocal EnableExtensions
cd /d "%~dp0"

set "APP=eMarkdown"
rem VERSION is read from package.json (single source of truth) after the checks below
set "ROOT=%~dp0"
set "DIST=%ROOT%dist"
set "OUT=%DIST%\%APP%"
set "PAUSE_AT_END=1"
if /i "%~1"=="nopause" set "PAUSE_AT_END=0"
if /i "%~2"=="nopause" set "PAUSE_AT_END=0"

rem ---------------------------------------------------------------- checks
where node >nul 2>&1 || (echo [ERROR] Node.js was not found. Install Node.js 20 LTS: https://nodejs.org/ & goto :fail)
where npm >nul 2>&1 || (echo [ERROR] npm was not found. Reinstall Node.js. & goto :fail)
where dotnet >nul 2>&1 || (echo [ERROR] .NET SDK was not found. Install .NET 8 SDK: https://dotnet.microsoft.com/download & goto :fail)
set "SDKCOUNT=0"
for /f %%v in ('dotnet --list-sdks 2^>nul ^| find /c /v ""') do set "SDKCOUNT=%%v"
if "%SDKCOUNT%"=="0" (echo [ERROR] dotnet is installed but no .NET SDK was found. Install the .NET 8 SDK. & goto :fail)
set "VERSION="
for /f "delims=" %%v in ('node -p "require('./package.json').version"') do set "VERSION=%%v"
if not defined VERSION (echo [ERROR] Could not read "version" from package.json. & goto :fail)
set "ZIP=%DIST%\%APP%_x64_v%VERSION%.zip"

echo ==========================================================
echo   %APP% %VERSION%  -  build for Windows x64
echo ==========================================================
for /f "delims=" %%v in ('node -v') do echo   Node.js : %%v
for /f "delims=" %%v in ('dotnet --version') do echo   .NET SDK: %%v
echo.

if /i "%~1"=="clean" (
  echo [clean] removing node_modules, build, dist ...
  if exist node_modules rd /s /q node_modules
  if exist build rd /s /q build
  if exist dist rd /s /q dist
)

rem ---------------------------------------------------------------- 1. npm
echo [1/4] JavaScript packages
if exist "node_modules\esbuild\package.json" (
  echo       node_modules found - skipped. Run "build.bat clean" to reinstall.
) else (
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :fail
)

rem ---------------------------------------------------------------- 2. web UI
echo.
echo [2/4] Web UI (translation check + esbuild)
call node scripts\check-i18n.mjs
if errorlevel 1 (echo [ERROR] Fix the translations in src\i18n.js. & goto :fail)
call node scripts\build-web.mjs
if errorlevel 1 goto :fail

rem ---------------------------------------------------------------- 3. exe
echo.
echo [3/4] eMarkdown.exe (.NET Framework 4.8, x64)
if exist build\app rd /s /q build\app
dotnet build app\eMarkdown.csproj -c Release -nologo -v:minimal -p:Version=%VERSION%
if errorlevel 1 goto :fail
if not exist build\app\eMarkdown.exe (echo [ERROR] build\app\eMarkdown.exe was not produced. & goto :fail)

rem ---------------------------------------------------------------- 4. package
echo.
echo [4/4] Packaging
if exist "%OUT%" rd /s /q "%OUT%"
mkdir "%OUT%" || goto :fail
xcopy /e /i /q /y "build\app\*" "%OUT%\" >nul || goto :fail
xcopy /e /i /q /y "build\web" "%OUT%\web\" >nul || goto :fail
xcopy /e /i /q /y "samples" "%OUT%\samples\" >nul || goto :fail
copy /y "installer\install.bat" "%OUT%\" >nul || goto :fail
copy /y "installer\uninstall.bat" "%OUT%\" >nul || goto :fail
copy /y "installer\README.txt" "%OUT%\" >nul || goto :fail
if exist "build\THIRD-PARTY-NOTICES.txt" copy /y "build\THIRD-PARTY-NOTICES.txt" "%OUT%\" >nul
rem Optional: put the Evergreen Standalone WebView2 installer in redist\ for PCs without WebView2
if exist "redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" copy /y "redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" "%OUT%\" >nul
del /q "%OUT%\*.pdb" >nul 2>&1
del /q "%OUT%\*.xml" >nul 2>&1

set "LOADER=0"
if exist "%OUT%\WebView2Loader.dll" set "LOADER=1"
if exist "%OUT%\runtimes\win-x64\native\WebView2Loader.dll" set "LOADER=1"
if "%LOADER%"=="0" echo [WARN] WebView2Loader.dll was not found in the output. The app may not start.

if exist "%ZIP%" del /q "%ZIP%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Compress-Archive -LiteralPath \"%OUT%\" -DestinationPath \"%ZIP%\" -CompressionLevel Optimal"
if errorlevel 1 goto :fail
if not exist "%ZIP%" goto :fail

echo.
echo ==========================================================
echo   BUILD SUCCEEDED
echo   App folder : %OUT%
echo   Zip package: %ZIP%
for %%A in ("%ZIP%") do echo   Zip size   : %%~zA bytes
echo.
echo   Try it now : "%OUT%\eMarkdown.exe" "%OUT%\samples\sample.md"
echo   Install    : unzip, then run install.bat
echo ==========================================================
if "%PAUSE_AT_END%"=="1" pause
exit /b 0

:fail
echo.
echo **********************************************************
echo   BUILD FAILED - see the messages above.
echo **********************************************************
if "%PAUSE_AT_END%"=="1" pause
exit /b 1
