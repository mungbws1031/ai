@echo off
cd /d "%~dp0"
if /i "%1"=="auto" (
  echo waiting for network and Tailscale at boot ...
  timeout /t 25 /nobreak ^>nul
)
echo [1/2] Tailscale HTTPS ^(tailnet only^) -^> http://127.0.0.1:8000
tailscale serve --bg 8000
tailscale serve status
echo.
echo [2/2] starting igsave ... ^(close this window to stop the server^)
pip install -q -U -r requirements.txt
python server.py
pause
