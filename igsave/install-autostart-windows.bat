@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\igsave.lnk'); $s.TargetPath='%~dp0start-windows-https.bat'; $s.Arguments='auto'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Save()"
if errorlevel 1 (echo FAILED) else (echo OK: igsave will start minimized when Windows starts.)
pause
