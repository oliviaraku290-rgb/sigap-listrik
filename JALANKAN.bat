@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js belum terpasang. Pasang dulu dari nodejs.org & pause & exit /b)
cd client
call npm install || goto selesai
call npm run build || goto selesai
cd ..\server
call npm install || goto selesai
start "" /b cmd /c "timeout /t 4 >nul & start http://localhost:3001"
call npm start
:selesai
pause
