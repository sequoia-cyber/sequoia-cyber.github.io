@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "PORT=8765"

:CHECK_PORT
netstat -ano | findstr /C:":%PORT% " >nul 2>&1
if errorlevel 1 goto PORT_OK
set /a PORT+=1
if %PORT% GEQ 8790 goto NO_PORT
goto CHECK_PORT

:NO_PORT
echo No free port found between 8765 and 8789.
pause
exit /b 1

:PORT_OK
set "PYCMD=python"
where python >nul 2>&1
if errorlevel 1 (
  where py >nul 2>&1
  if errorlevel 1 goto NO_PY
  set "PYCMD=py -3"
)

echo Starting local preview on http://127.0.0.1:%PORT%/
start "" /b %PYCMD% -m http.server %PORT% --bind 127.0.0.1
timeout /t 1 >nul
start "" "http://127.0.0.1:%PORT%/"
echo.
echo Server is running. Keep this window open; close it to stop the server.
pause >nul
exit /b 0

:NO_PY
echo Python 3 was not found on PATH.
echo Install Python 3, or run this from the project folder:
echo   python -m http.server 8765
pause
exit /b 1
