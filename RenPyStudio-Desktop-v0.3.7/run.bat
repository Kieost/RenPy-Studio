@echo off
setlocal EnableExtensions
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto install
".venv\Scripts\python.exe" -c "import sys, webview, PIL; from PIL import Image, ImageOps; assert (10,4) <= tuple(map(int,PIL.__version__.split('.')[:2])) < (13,0); assert (3,10) <= sys.version_info[:2] <= (3,13) and sys.maxsize > 2**32" >nul 2>&1
if errorlevel 1 goto install
goto launch

:install
call setup.bat /quiet
if errorlevel 1 goto setup_failed

:launch
echo Starting RenPy Studio...
".venv\Scripts\python.exe" studio.py
if errorlevel 1 goto launch_failed
exit /b 0

:setup_failed
echo.
echo Installation failed. The original error is shown above.
pause
exit /b 1

:launch_failed
echo.
echo Application launch failed.
echo Check the error above and, if present, this log:
echo %LOCALAPPDATA%\RenPyStudio\startup-error.log
pause
exit /b 1
