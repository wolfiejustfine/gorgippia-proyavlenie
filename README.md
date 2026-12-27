# Проявление. 50 лет Горгиппии

**Анапа · 1977–2027** &nbsp; / &nbsp; [Промпт для нового чата](NEW-CHAT.txt) · [Продолжить разработку](START-HERE.md) · [Скачать выпуск](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/tag/director-2026-12-27) · [Восстановить материалы](docs/proyavlenie/release/README.md)

За столом археолога стоят пять коробок. В первой нужно разглядеть античную улицу на мокром отпечатке. К пятому развороту юбилейного альбома возникает вопрос, кто из людей, сохранивших Горгиппию, так и остался за кадром.

![Пять десятилетий на корешках коробок. Начало шестиминутного показа](output/director/views/lamp.jpg)

## Шесть минут, чтобы увидеть музей

Версия для внутренней встречи с директором Анапского археологического музея «Горгиппия». Оба фильма длятся ровно 06:00. В них звучат голос Григория, прибой, бумага, вода, инструменты и затвор. Субтитры видны в кадре.

| Для чего | Что скачать | Как открыть |
|---|---|---|
| Отправить один файл | [MP4 · 720p · 22,4 МБ](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/gorgippia-720p.mp4) | Обычный видеоплеер |
| Показать на большом экране | [MP4 · 1080p · 267 МБ](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/gorgippia-1080p.mp4) | В полной копии есть метки семи глав |
| Дать гостю поработать с предметами | [Комплект для встречи · ZIP · 43,6 МБ](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/museum-kit.zip) | Распаковать и открыть **Проявление.html** |
| Продолжить работу на другом компьютере | [Исходники на дату выпуска · ZIP](https://github.com/wolfiejustfine/gorgippia-proyavlenie/archive/refs/tags/director-2026-12-27.zip) | Распаковать и прочитать [START-HERE.md](START-HERE.md) |

Репозиторий и оба релиза можно скачать без входа в GitHub. Для просмотра достаточно самого MP4 или локального HTML. **Перед публичным показом** нужно согласовать с музеем подписи и использование фотографий из дел II и V.

## За столом археолога

В скачанном проекте откройте `output/director/Проявление.html` в Chrome или Edge с WebGL 2. Интернет для показа не требуется. На странице GitHub виден код HTML. Для запуска скачайте файл на компьютер.

- **Автопоказ** идёт от письма до пустого места для общего снимка. Пробел ставит показ на паузу, стрелки переключают главы, R повторяет текущий план, M управляет звуком, F открывает полный экран. CC переключает субтитры.
- **С ведущим** позволяет остановиться у находки. Нажмите «Передать зрителю», затем «Продолжить показ». Пробная работа с предметами сохраняет личный альбом посетителя без изменений.
- **В кабинет** открывает самостоятельное прохождение. Выберите коробку, соберите альбом и наметьте маршрут по музею. Для прямого перехода к прежнему меню добавьте `#cabinet` к адресу HTML.

| [Улица под ногами](docs/proyavlenie/street.md) | [Два Неокла](docs/proyavlenie/neokl.md) | [Тайна золотого листа](docs/proyavlenie/gold.md) |
|---|---|---|
| ![Улица в отпечатке](output/director/views/street.jpg) | ![Подвеска](output/director/views/pendant.jpg) | ![Золотой лист](output/director/views/leaf.jpg) |

## На встрече и после неё

[Памятка ведущему на A4](output/director/Памятка.pdf) · [55 кадров](output/director/views/) · [Текст по времени](output/director/Реплики.srt) · [Вопросы к музею](docs/proyavlenie/review.md)

В папке [output/director](output/director/) также есть локальные страницы «Галерея», «Сценарий», «Дикторский текст», «Ведущему» и «Маршрут». Два MP3 содержат только речь. Полное звуковое оформление есть в самом показе и в обоих фильмах.

[Замысел пяти расследований](docs/proyavlenie/five-investigations.md) · [Режиссура](docs/proyavlenie/director.md) · [Экспорт MP4](docs/proyavlenie/video.md) · [История выпусков](HISTORY.md) · [Архив](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/tag/archive-2026-12-27)

## Для разработчика

```sh
git clone https://github.com/wolfiejustfine/gorgippia-proyavlenie.git
cd gorgippia-proyavlenie
python -X utf8 scripts/release.py verify
npm ci
npm run build
npm run dev
```

[Руководство по переносу, изменениям и проверке](START-HERE.md) содержит готовое сообщение для нового чата. Для обычной сборки достаточно Node.js и npm. Все 52 реплики ElevenLabs, игровые модели и материалы уже включены в проект.
