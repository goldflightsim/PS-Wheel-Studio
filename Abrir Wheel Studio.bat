@echo off
title PS Wheel Studio
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale em https://nodejs.org ou abra o index.html direto.
  pause
  exit /b 1
)
echo Iniciando PS Wheel Studio... (feche esta janela para parar o servidor)
node serve.js --open
pause
