@echo off
rem ==========================================================================
rem  eMarkdown uninstaller (per user)
rem ==========================================================================
setlocal EnableExtensions
set "DEST=%LOCALAPPDATA%\Programs\eMarkdown"
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\eMarkdown.lnk"

echo ==========================================================
echo   eMarkdown - uninstall
echo ==========================================================

tasklist /FI "IMAGENAME eq eMarkdown.exe" 2>nul | find /I "eMarkdown.exe" >nul
if not errorlevel 1 (
  echo [!] eMarkdown is running. Please close all eMarkdown windows first.
  pause
  exit /b 1
)

choice /C YN /M "Remove eMarkdown from this PC"
if errorlevel 2 exit /b 0

if exist "%DEST%\eMarkdown.exe" (
  echo Removing file type registration...
  start "" /wait "%DEST%\eMarkdown.exe" --unregister
)
if exist "%LNK%" del /q "%LNK%"

choice /C YN /M "Also delete settings and cache (%APPDATA%\eMarkdown, %LOCALAPPDATA%\eMarkdown)"
if errorlevel 2 goto :files
if exist "%APPDATA%\eMarkdown" rd /s /q "%APPDATA%\eMarkdown"
if exist "%LOCALAPPDATA%\eMarkdown" rd /s /q "%LOCALAPPDATA%\eMarkdown"

:files
echo Removing program files...
echo Done. eMarkdown has been removed.
pause
cd /d "%TEMP%"
rem The trick below lets this script delete the folder it is running from.
(goto) 2>nul & if exist "%DEST%" rd /s /q "%DEST%"
