@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-grok-wallet.ps1"
if errorlevel 1 (
  echo.
  echo Bitget Grok Wallet startup failed. Read the message above.
  pause
)
endlocal
