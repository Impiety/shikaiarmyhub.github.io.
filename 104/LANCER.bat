@echo off
cd /d "%~dp0"
echo Site disponible sur http://localhost:8080  (ferme cette fenetre pour arreter)
start "" http://localhost:8080
where python >nul 2>nul
if %errorlevel%==0 (python -m http.server 8080) else (npx --yes http-server -p 8080 -c-1)
