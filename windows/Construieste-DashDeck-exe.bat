@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Instalez pachetele, dureaza putin...
  call npm install
)
echo Construiesc DashDeck.exe...
call npm run dist
echo.
echo Gata. Fisierul este in folderul "dist".
pause
