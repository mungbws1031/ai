@echo off
cd /d "%~dp0"
echo [1/2] Tailscale HTTPS ^(tailnet only^) -^> http://127.0.0.1:8000
tailscale serve --bg 8000
tailscale serve status
echo.
echo [2/2] starting igsave ... ^(close this window to stop the server^)
pip install -q -U -r requirements.txt
python server.py
pause
