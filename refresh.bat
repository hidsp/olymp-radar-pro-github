@echo off
rem Обновление живой базы OlympRadar Pro: сбор новых материалов с источников,
rem дозапись в public/data/catalog-live.json, сборка и деплой на surge.sh.
rem Запускать вне сэндбокса, в обычном cmd. Требуется Node.js.
echo === OlympRadar Pro: обновление живой базы ===
cd /d "%~dp0"
if not exist node_modules (
  echo Устанавливаю зависимости...
  call npm install || goto :fail
)
echo === Сбор новых материалов ===
call node scripts/refresh-catalog.mjs || goto :fail
echo === Сборка ===
call npm run build || goto :fail
echo === Деплой dist на surge.sh ===
npx --yes surge ./dist https://olymp-radar-pro.surge.sh
if errorlevel 1 (
  echo surge завершился с ошибкой. Запустите вручную: npx surge ./dist
  exit /b 1
)
echo Готово: база обновлена и выложена на https://olymp-radar-pro.surge.sh
exit /b 0
:fail
echo Обновление не удалось.
exit /b 1
