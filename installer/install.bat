@echo off
rem ==========================================================================
rem  eMarkdown installer (per user, no administrator rights required)
rem   - copies the app to %LOCALAPPDATA%\Programs\eMarkdown
rem   - registers .md / .markdown (HKCU) and adds a Start menu shortcut
rem ==========================================================================
setlocal EnableExtensions
set "SRC=%~dp0"
set "DEST=%LOCALAPPDATA%\Programs\eMarkdown"
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\eMarkdown.lnk"
set "WV2ID={F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"

echo ==========================================================
echo   eMarkdown - install
echo   Target: %DEST%
echo ==========================================================

if not exist "%SRC%eMarkdown.exe" (
  echo [ERROR] eMarkdown.exe was not found next to install.bat.
  echo         Please extract the whole zip file first.
  goto :fail
)

tasklist /FI "IMAGENAME eq eMarkdown.exe" 2>nul | find /I "eMarkdown.exe" >nul
if not errorlevel 1 (
  echo [!] eMarkdown is running. Please close all eMarkdown windows and run install.bat again.
  goto :fail
)

rem ---------------------------------------------------------------- WebView2 runtime
set "WV2="
reg query "HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\%WV2ID%" /v pv >nul 2>&1 && set "WV2=1"
reg query "HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients\%WV2ID%" /v pv >nul 2>&1 && set "WV2=1"
reg query "HKCU\Software\Microsoft\EdgeUpdate\Clients\%WV2ID%" /v pv >nul 2>&1 && set "WV2=1"
if not defined WV2 (
  echo [!] Microsoft Edge WebView2 Runtime was not detected.
  if exist "%SRC%MicrosoftEdgeWebView2RuntimeInstallerX64.exe" (
    echo     Installing WebView2 Runtime from the package...
    "%SRC%MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install
  ) else (
    echo     eMarkdown needs it. Windows 11 and updated Windows 10 already include it.
    echo     Offline installer: "Evergreen Standalone Installer x64" from Microsoft.
  )
)

rem ---------------------------------------------------------------- copy files
echo Copying files...
robocopy "%SRC%." "%DEST%" /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 /XF install.bat MicrosoftEdgeWebView2RuntimeInstallerX64.exe >nul
if errorlevel 8 (
  echo [ERROR] Copy failed.
  goto :fail
)

rem ---------------------------------------------------------------- register
echo Registering .md file type (current user)...
start "" /wait "%DEST%\eMarkdown.exe" --register
if errorlevel 1 echo [WARN] Registration returned an error.

echo Creating Start menu shortcut...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:LNK); $s.TargetPath=$env:DEST+'\eMarkdown.exe'; $s.WorkingDirectory=$env:DEST; $s.Description='Markdown viewer / editor'; $s.Save()" >nul 2>&1

echo.
echo ==========================================================
echo   Installed successfully.
echo.
echo   To open .md files with eMarkdown by default (one time):
echo     Settings ^> Apps ^> Default apps ^> eMarkdown ^> .md
echo     or right-click a .md file ^> Open with ^> eMarkdown ^> Always
echo ==========================================================
choice /C YN /M "Open Windows 'Default apps' settings now"
if errorlevel 2 goto :done
start "" "ms-settings:defaultapps?registeredAppUser=eMarkdown"

:done
echo.
pause
exit /b 0

:fail
echo.
pause
exit /b 1
