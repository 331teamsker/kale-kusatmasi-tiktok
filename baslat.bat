@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Kale Kusatmasi - TikTok Live Sunucusu
echo.
echo   Kale Kusatmasi baslatiliyor...
echo   Oyun Ekrani   : http://localhost:8080/
echo   Kontrol Paneli: http://localhost:8080/panel
echo.
start "" http://localhost:8080/panel
"%~dp0tools\node\node.exe" server.js
pause
