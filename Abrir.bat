@echo off
title LetraDigital
cd /d "%~dp0"
node --no-warnings -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js LTS em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b 1
)
echo.
echo   LOGIN          SENHA
echo   coordenador    coord1234
echo   pascom         pascom1234
echo   projetor       projetor1234
echo   ministerio     ministerio1234
echo   som            som1234
echo.
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:8787"
node --no-warnings dev/server.mjs
echo.
echo O LetraDigital foi encerrado. Se apareceu "EADDRINUSE", ele ja estava aberto em outra janela.
pause
