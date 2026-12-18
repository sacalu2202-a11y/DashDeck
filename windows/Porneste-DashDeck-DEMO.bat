@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if exist node_modules\electron\dist\electron.exe goto run
:install
echo Se instaleaza componentele (cateva minute). Nu inchide fereastra.
if exist node_modules rmdir /s /q node_modules
call npm install
if exist node_modules\electron\dist\electron.exe goto run
echo Descarcarea Electron nu s-a terminat. Incerc din nou...
call node node_modules\electron\install.js
if exist node_modules\electron\dist\electron.exe goto run
goto fail
:run
call npm run demo
goto end
:nonode
echo Node.js nu este instalat. Descarca versiunea LTS de la https://nodejs.org , instaleaza-l si porneste din nou acest fisier.
pause
goto end
:fail
echo.
echo Nu s-a putut descarca Electron. Cauze obisnuite: internet instabil, antivirus sau firewall care blocheaza descarcarea.
echo Copiaza mesajul de mai sus si trimite-l.
pause
:end
