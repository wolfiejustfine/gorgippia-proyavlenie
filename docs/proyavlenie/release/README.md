# Восстановление «Проявления» на другом компьютере

[Продолжить разработку](../../../START-HERE.md) · [Режиссёрский выпуск](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/tag/director-2026-12-27) · [Архив предыдущих этапов](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/tag/archive-2026-12-27)

Репозиторий и оба релиза доступны без входа в GitHub. Подготовленный фильм можно передать директору одним файлом.

## Что брать с собой

| Материал | Где находится | Состав |
|---|---|---|
| Текущая разработка | [Репозиторий](https://github.com/wolfiejustfine/gorgippia-proyavlenie) или [снимок по тегу](https://github.com/wolfiejustfine/gorgippia-proyavlenie/archive/refs/tags/director-2026-12-27.zip) | Исходники, зависимости по lock-файлу, материалы, рабочие модели, 52 реплики, HTML, сценарии и проверки |
| Фильмы | [720p](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/gorgippia-720p.mp4) · [1080p](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/gorgippia-1080p.mp4) | Две законченные версии MP4 с голосом и шумами |
| Встреча | [museum-kit.zip](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/museum-kit.zip) | 65 файлов. После распаковки откройте «Проявление.html». MP4 скачиваются отдельно |
| Монтаж диктора | [voice-session.zip](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/voice-session.zip) | Дубли, разметка, план чтения, монтажные решения и скрипты |
| Модели до упрощения | [original-models.zip](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/download/director-2026-12-27/original-models.zip) | Ключ и лупа из Tripo в исходном разрешении |
| Прежние версии | [19 частей архива](https://github.com/wolfiejustfine/gorgippia-proyavlenie/releases/tag/archive-2026-12-27) | 1 019 файлов, включая галереи, сборки, старые исходники и промежуточные сохранения |

Для продолжения разработки скачайте и распакуйте [ZIP ветки main](https://github.com/wolfiejustfine/gorgippia-proyavlenie/archive/refs/heads/main.zip). В ней есть промпт для нового чата и загрузка материалов без входа в GitHub. В исходниках по тегу сохранена прежняя версия скрипта для GitHub CLI. Проект можно открыть из папки `output/director/` даже до установки зависимостей. Для получения файлов релиза без командной строки откройте раздел **Assets** под описанием выпуска на GitHub. Чтобы вручную вернуть модели и монтажную сессию в дерево проекта, распакуйте их ZIP в корень копии, рядом с `package.json`.

## Проверить и вернуть файлы автоматически

Нужен Python 3.10 или новее со стандартной библиотекой. На исходной машине использована версия 3.12. Скрипт в ветке `main` загружает открытые вложения по HTTPS. Запускайте команды из корня проекта. На машине с Linux или macOS команда Python может называться `python3`.

```sh
git clone https://github.com/wolfiejustfine/gorgippia-proyavlenie.git
cd gorgippia-proyavlenie
python -X utf8 scripts/release.py verify
```

Команда `verify` без группы проверяет сохранённые в Git материалы версии для директора, исходные реплики, хронометраж и связь протоколов испытаний с HTML. Для загрузки выберите нужные группы.

```sh
python -X utf8 scripts/release.py restore films kit
python -X utf8 scripts/release.py restore voice models
python -X utf8 scripts/release.py restore history --pick "output/jubilee/*"
```

- `films` восстанавливает обе копии фильма в `output/director/` с исходными русскими названиями.
- `kit` создаёт `output/Проявление-Шесть-минут.zip`.
- `voice` создаёт каталог `voice-session/` с собственной инструкцией. Готовые реплики уже есть в `src/director/voices/`.
- `models` создаёт `docs/proyavlenie/tripo/raw/`.
- `history` без маски возвращает все предыдущие выпуски. Пример для версии перед озвучкой — `python -X utf8 scripts/release.py restore history --pick "output/archive/before-director-voice/*"`. Список путей находится в [history.json](history.json). Маску заключайте в кавычки и используйте прямые слеши.

Для полного переноса с кэшем оставьте минимум 6 ГБ свободного места без учёта повторного рендера. Полная команда загружает примерно 1,45 ГБ вложений. После восстановления в `output/` будет 1 092 исходных файла общим объёмом около 3,5 ГБ. Дополнительно восстановятся два GLB и 20 файлов монтажной сессии.

```sh
python -X utf8 scripts/release.py restore all
python -X utf8 scripts/release.py verify all
```

**Существующие файлы сохраняются.** Если файл уже есть и его контрольная сумма отличается, скрипт останавливается и сообщает путь. Это ожидаемо после редактирования или новой сборки. Версию от 27.12.2026 восстанавливайте в отдельной копии на соответствующем теге. После обрыва загрузки повторите команду. Целые вложения и восстановленные файлы используются повторно.

## Перенос без сети

Скопируйте распакованные исходники и нужные вложения на накопитель. На принимающей машине поместите вложения под исходными английскими именами в `.release-cache/` в корне проекта или укажите свою папку. Для полного восстановления возьмите пять вложений из режиссёрского релиза и все 19 файлов `history-01.zip` … `history-19.zip` из архивного. Файлы `SHA256SUMS.txt` и автоматически создаваемые GitHub архивы исходников в кэш класть не требуется.

```sh
python -X utf8 scripts/release.py restore all --offline --cache "D:/Gorgippia/assets"
python -X utf8 scripts/release.py verify all
```

Восстановление читает [манифест выпуска](manifest.json) и [указатель архива](history.json). У архивных частей повторяющиеся фрагменты исходных ZIP хранятся один раз. Их восстанавливает [release.py](../../../scripts/release.py), сохраняя исходные имена и байты. Части не требуется распаковывать или склеивать вручную. В каждом релизе есть собственный `SHA256SUMS.txt`. Контрольные суммы вложений и готовых файлов сверяются автоматически.

Ни для восстановления, ни для просмотра не нужны файлы из старых чатов, доступы к генераторам или прежняя папка пользователя. Личные сохранения в браузере, локальные черновики, секреты и временные файлы рендера в комплект не входят.
