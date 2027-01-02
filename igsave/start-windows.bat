@echo off
cd /d "%~dp0"
pip install -q -U -r requirements.txt
echo igsave starting on port 8000 ... (close this window to stop)
python server.py
pause
