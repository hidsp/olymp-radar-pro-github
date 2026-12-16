# OlympRadar Pro для Windows

Версия x64 запускается из `releases/OlympRadar.exe`. Включает .NET 8 Desktop. Для документов нужен Microsoft Edge WebView2 Runtime. Если его нет на машине, [загрузите Evergreen Runtime с сайта Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/).

Сборка не подписана коммерческим сертификатом. Перед запуском проверьте, что файл получен из нужной ветки. Установка в Program Files и права администратора приложению не нужны.

## Рабочее место

Studio: левая панель переключает режимы, центр содержит dashboard, каталог или текущий материал. Контекстный конспект и локальный тьютор открываются справа по запросу. Смотрите [предпросмотр и новые инструменты](STUDIO.md).

| Сочетание | В окне OlympRadar |
| --- | --- |
| Ctrl+K | Открыть поиск по теме, названию или организации |
| Ctrl+B | Добавить в трек или убрать из него |
| Ctrl+J | Развернуть занятие и переключить задачи рядом |
| Ctrl+S | Сохранить профиль JSON |

При узком окне панель навигации сворачивается до иконок. Для личной ссылки на PDF или видео откройте «Библиотеку». Внешние страницы олимпиад и архивов открываются в браузере.

## Обновление каталога и обмен

При запуске и раз в час рабочее место проверяет опубликованную ленту catalog-data. В «Моём прогрессе» доступны обмен профилем и выбор модели Ollama. Для консоли справа используется самая компактная обнаруженная разговорная модель. Для поиска по смыслу откройте «Локальная модель» и выберите установленную модель эмбеддингов.

## Данные

- Профиль хранится в `%LOCALAPPDATA%\OlympRadarPro\profile.json`. Перед импортом прежняя версия копируется в `previous.json`. Экспорт содержит личные заметки. Для переноса достаточно обычного JSON версии 1.
- Копии разрешённых учебных файлов находятся в `%LOCALAPPDATA%\OlympRadarPro\courses`. Команда «Сохранить курс на диск» копирует доступные материалы из поставки. Кэш просмотрщика WebView2 хранится отдельно в каталоге Browser.
- Для локального тьютора запустите Ollama с установленной текстовой моделью. Приложение обращается к `127.0.0.1:11434`, выбирает небольшую установленную модель и передаёт вопрос с описанием текущего занятия. Если сервер выключен, используется поиск.
- Нативная оболочка WPF и WebView2 содержит отдельную сборку Studio с общим движком задач, планов, документов и Python. Локальная библиотека встроена в EXE, обращение к сайту на Surge для запуска не требуется.

## Сборка

В PowerShell из корня проекта с Node 24, .NET SDK 8 и WebView2 Runtime выполните

```powershell
npm ci
npm run export:learning
node apps/desktop/prepare.mjs
node --import tsx apps/desktop/sample.ts
Remove-Item -ErrorAction SilentlyContinue apps/desktop/assets.zip
[IO.Compression.ZipFile]::CreateFromDirectory("$PWD/apps/desktop/dist","$PWD/apps/desktop/assets.zip")
dotnet publish apps/desktop/OlympRadar.csproj -c Release -r win-x64 --self-contained true -o package
Start-Process -Wait -FilePath "$PWD/package/OlympRadar.exe" -ArgumentList '--smoke'
Get-Content smoke.log
node --import tsx scripts/check-transfer.ts desktop-transfer.json
```

Тестовый запуск использует отдельный временный профиль. Он проверяет наличие PDF, сохранение конспекта, копирование курса и загрузку KaTeX, затем обрабатывает тестовый JSON.
