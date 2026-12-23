@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "QUIET=0"
if /i "%~1"=="/quiet" set "QUIET=1"
echo.
echo ===== RenPy Studio - Setup =====
echo.
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -c "import sys; assert (3,10,1) <= sys.version_info[:3] < (3,14) and sys.version_info.releaselevel == 'final' and sys.maxsize > 2**32" >nul 2>&1
    if not errorlevel 1 goto install
)
set "PY_LAUNCH="
for %%V in (3.12 3.13 3.11 3.10) do call :try_version %%V
if defined PY_LAUNCH goto create
python -c "import sys; assert (3,10,1) <= sys.version_info[:3] < (3,14) and sys.version_info.releaselevel == 'final' and sys.maxsize > 2**32" >nul 2>&1
if not errorlevel 1 set "PY_LAUNCH=python"
if not defined PY_LAUNCH goto no_python

:create
echo [1/3] Creating local virtual environment with %PY_LAUNCH% ...
%PY_LAUNCH% -m venv --clear ".venv"
if errorlevel 1 goto fail

:install
echo [1/3] Selected Python:
".venv\Scripts\python.exe" -VV
".venv\Scripts\python.exe" -m pip --version >nul 2>&1
if not errorlevel 1 goto deps
".venv\Scripts\python.exe" -m ensurepip --upgrade
if errorlevel 1 goto fail

:deps
echo [2/3] Installing desktop dependencies...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto fail
echo [3/3] Checking installation...
".venv\Scripts\python.exe" -m pip check
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -c "import webview, PIL; from PIL import Image, ImageOps; assert (10,4) <= tuple(map(int,PIL.__version__.split('.')[:2])) < (13,0); print('Desktop dependencies OK; Pillow '+PIL.__version__)"
if errorlevel 1 goto fail
echo.
echo Setup complete. Double-click run.bat to start RenPy Studio.
if "%QUIET%"=="0" pause
exit /b 0

:try_version
if defined PY_LAUNCH exit /b 0
py -%1-64 -c "import sys; assert (3,10,1) <= sys.version_info[:3] < (3,14) and sys.version_info.releaselevel == 'final' and sys.maxsize > 2**32" >nul 2>&1
if not errorlevel 1 set "PY_LAUNCH=py -%1-64"
exit /b 0

:no_python
echo No supported 64-bit Python found.
echo Supported stable versions: Python 3.10.1 through 3.13.
echo Python 3.10.0 has a known disassembly bug that breaks PyInstaller.
echo Install Python 3.12 or 3.13 64-bit from https://www.python.org/downloads/windows/
echo Then run build.bat again. The existing .venv has not been cleared.
py -0p
goto fail

:fail
echo.
echo Setup failed. Read the error above. No system Python was changed.
if "%QUIET%"=="0" pause
exit /b 1
