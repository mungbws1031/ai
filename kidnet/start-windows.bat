@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 게임 시간 지킴이
python server.py %*
if errorlevel 9009 py server.py %*
pause
