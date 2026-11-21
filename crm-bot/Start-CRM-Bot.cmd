@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv || goto failed
)
".venv\Scripts\python.exe" -c "from importlib.metadata import version; import PIL, rapidocr, onnxruntime; assert tuple(map(int, version('playwright').split('.')[:2])) >= (1, 65); assert tuple(map(int, version('rapidocr').split('.')[:2])) >= (3, 10)" 2>nul
if errorlevel 1 (
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
)
".venv\Scripts\python.exe" bot.py
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo Bot start nahi hua. Upar ka error dekhiye.
pause
exit /b 1
