@echo off
chcp 65001 >nul
title Meu ComÃ©rcio - Servidor Local
cd /d "%~dp0"

echo ==================================================
echo              MEU COMERCIO - INICIANDO
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERRO] Node.js nao encontrado neste computador.
    echo Instale o Node.js em https://nodejs.org e tente novamente.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" goto :instalar
if not exist "backend\node_modules" goto :instalar
if not exist "frontend\node_modules" goto :instalar
goto :iniciar

:instalar
echo Instalando dependencias pela primeira vez...
echo Aguarde alguns instantes...
echo.
call npm.cmd install
if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao instalar dependencias.
    pause
    exit /b 1
)

:iniciar
echo Iniciando Backend (porta 3000) e Frontend (porta 5173)...
echo.
echo   Endereco: http://localhost:5173
echo   Email:    admin@meucomercio.local
echo   Senha:    admin123
echo.
echo O navegador abrira automaticamente em instantes.
echo Para encerrar o sistema, feche esta janela ou pressione Ctrl+C.
echo ==================================================
echo.

start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5173"

call npm.cmd run dev

echo.
echo Servidor encerrado.
pause
