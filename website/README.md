# BMO Website V3

Англоязычный сайт для защиты проекта BMO, настольного робота-учителя английского. Готовая сборка находится в `dist/`. Для запуска нужен Python 3 и браузер. Медиа и браузерные демонстрации работают при отключённом интернете.

## Запуск готовой сборки

Распакуйте ZIP, откройте терминал в папке `BMO_WEBSITE_V3` и выполните:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Откройте [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Для остановки сервера нажмите Ctrl+C.

В разделе **Inside BMO** откройте **Exploded View**. Ползунок **Assembly spacing** раздвигает корпус, электронику, руки, ноги и боковые надписи. **Transparent shell** позволяет увидеть детали за стенками. Кнопки справа или список **Component** на телефоне открывают отдельный 3D-вид каждой детали.

На первом экране нажмите на интерактивный дисплей BMO, чтобы менять выражения. Анимация включается и останавливается кнопкой под дисплеем.

Навигация ведёт по шести разделам ТЗ для защиты ACEN1401. В **Overview** описаны проблема, цель и вклад по направлениям. **Architecture** показывает движение данных, **Code** содержит блок-схему голосового цикла и фрагменты кода. В **The build** есть таблица из 11 позиций с количеством, интерфейсами и ссылками на 3D-модели. **Controls** показывает жесты и голосовой цикл, **Applications** описывает сценарии использования и ограничения.

В **Arcade** доступны браузерные версии всех десяти игр из архива BMO. В **Validation** указаны источники и статус проверок.

## Редактирование

```sh
npm ci
npm run dev
npm run build
```

Используйте Node.js 22.12 или новее в ветке 22. Разметка в `index.html`, тексты и реплики в `src/content.ts`, стили в `src/style.css`, медиа в `public/media/`. Сборка использует относительные пути для размещения в подкаталоге. ZIP включает исходники и собранный сайт.

## Netlify

[Публичная версия для защиты](https://bmo-english-tutor.netlify.app/). Конфигурация `netlify.toml` задаёт сборку через `npm run build` и публикацию папки `dist/`.

## Происхождение материалов

| Материал | Источник |
|---|---|
| Прототип в галерее | IMG_5958.JPG и IMG_5959.JPG |
| Ролик | IMG_5961.MOV, 8,34 секунды. H.264/AAC, портретный кадр 720 × 1280 |
| Фото внутренностей и съёмной панели | BMO_English_Learning_Original_Design.pptx и новое фото открытого корпуса из чата |
| Фото Raspberry Pi и охлаждения | BMO_Website_V2_Final.html |
| CAD и разнесённый вид | Положения деталей корпуса экспортированы из Fusion. Панель Ø17 мм, держатель камеры и кнопки взяты из актуальных STL. Все 11 позиций из списка представлены упрощёнными моделями. Положение микрофона и аудиоадаптера показано ориентировочно |
| Назначение, архитектура и интерфейс | BMO_English_Learning_Original_Design.pptx, BMO_Website_V2_Final.html, bmo_project_full.zip и публичный репозиторий |
| Выражения лица | Кадры из программного рендерера `bmo_face` архива `bmo_code_full.zip` |
| Arcade | Браузерные адаптации игр из `bmo/arcade/games` архива `bmo_code_full.zip`. В шахматах используются `chess.js` и локальный поиск ходов. Режимы, звук и система рекордов BMO относятся к приложению робота |
| Диагностика камеры | BMO_Presentation_Materials_2026-12-07.zip |
| BMO Control Center | Скриншоты локального запуска `bmo-cloud-full.zip` без подключённого робота, доступны в разделе Controls |
| BMO Learning Center | Веб-версия с восемью упражнениями по мотивам `bmo/learning_ui` и `bmo/tutor` из `bmo-cloud-full.zip`. Кнопка Robot screenshots открывает исходные экраны. Реплики озвучены в Piper моделью [Custom BMO Voice от Be More Agent](https://github.com/brenpoly/be-more-agent/releases/tag/v1.0-voice) |

Диалог о заказе кофе, анимация состояний и игры выполняются в браузере. Видеоролик показывает физический прототип и работающий дисплей. Статусы проверок Raspberry Pi взяты из отчётов проекта и диагностических материалов.

Для проверки компоновки используйте исходный CAD. Веб-модели предназначены для визуального обзора. Разъёмы, провода и электроника моделировались приблизительно, по списку комплектующих, фотографиям сборки и документации производителей.

- [Raspberry Pi 5](https://www.raspberrypi.com/products/raspberry-pi-5/), [Active Cooler](https://www.raspberrypi.com/products/active-cooler/), [блок питания 27 Вт](https://www.raspberrypi.com/products/27w-power-supply/)
- [Waveshare 7inch DSI LCD](https://www.waveshare.com/7inch-dsi-lcd.htm), [Kingston Canvas Go! Plus](https://www.kingston.com/datasheets/SDCG4_en.pdf)
- [UGREEN 40964](https://ugreenindia.com/collections/pc-accessories-audio-accessories/products/ugreen-usb-audio-adapter-external-stereo-sound-card-3-5mm-headphone-mic-40964), [Mirfak MC1](https://www.mirfakaudio.com/download/MC1-User-Manual.pdf), [Defender SPK 22](https://defender.ru/product/spk-22)

[Исходный проект BMO](https://github.com/ravonek/BMO_voiceAssistant) · [Визуальный референс Project 00](https://borealis.tech/#project-00)

## Проверка и обновление медиа

При запущенной сборке установите браузер WebKit через `npx playwright install webkit`. Запустите `BMO_TEST_URL=http://127.0.0.1:8080/ node tools/verify.mjs`. Переменная `BMO_CHROME` позволяет выбрать путь к Chrome.

`tools/prepare_media.py` принимает папку с исходными вложениями. Для скрипта нужны Pillow и FFmpeg. `tools/build_scene.py` принимает папку с данными из `tools/export_fusion.py` и папку актуальных STL. Для обновления GLB нужны NumPy, trimesh и fast-simplification. Статичные CAD-кадры получаются командой `node tools/verify.mjs --capture-cad` и сохраняются в `qa-output/` для конвертации в WebP.

`tools/render_faces.py` принимает путь к `bmo_face/face_config.yaml` и путь к `public/media/robot-faces.webp`. Добавьте распакованную папку `bmo-cloud` в `PYTHONPATH` и установите pygame, PyYAML и Pillow перед экспортом. В сборку входят готовые кадры и уведомления о лицензиях.
