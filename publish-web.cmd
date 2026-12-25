@echo off
rem Rebuild the web app (iPhone / iPad home-screen version) and put it live on EAS Hosting.
cd /d "%~dp0"
call npx expo export -p web || exit /b 1
npx eas-cli@latest deploy --prod
