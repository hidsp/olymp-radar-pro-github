@echo off
rem Деплой OlympRadar Pro на surge.sh (запускать вне сэндбокса, в обычном cmd).
rem Требуется Node.js. При первом запуске surge спросит e-mail и пароль - создайте аккаунт на месте.
echo === OlympRadar Pro: сборка и деплой на surge.sh ===
cd /d "%~dp0"
if not exist node_modules (
  echo Устанавливаю зависимости...
  call npm install || goto :fail
)
echo === Сборка ===
call npm run build || goto :fail
echo === Деплой dist на surge.sh ===
echo Если домен занят, замените его на свободный: olymp-world.surge.sh или olymp-hub.surge.sh
npx --yes surge ./dist https://olymp-radar-pro.surge.sh
if errorlevel 1 (
  echo surge завершился с ошибкой. Попробуйте вручную: npx surge ./dist
  exit /b 1
)
echo Готово: https://olymp-radar-pro.surge.sh
exit /b 0
:fail
echo Сборка не удалась, деплой отменён.
exit /b 1
