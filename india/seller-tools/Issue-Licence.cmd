@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Issue-Licence.ps1"
if errorlevel 1 pause
