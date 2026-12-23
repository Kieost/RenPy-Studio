@echo off
setlocal EnableExtensions
cd /d "%~dp0"
call setup.bat /quiet
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements-build.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m PyInstaller --version
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m unittest discover -s tests -v
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m PyInstaller --noconfirm --clean RenPyStudio.spec
if errorlevel 1 goto fail
echo.
echo Build complete: dist\RenPyStudio.exe
pause
exit /b 0
:fail
echo.
echo Build failed. Read the error above.
pause
exit /b 1
