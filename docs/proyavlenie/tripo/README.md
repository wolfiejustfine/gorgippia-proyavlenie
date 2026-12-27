# Предметы кабинета

Для обоих предметов выбран Tripo Studio → 3D рабочая область → HD модель → одно изображение → H3.5. В интерфейсе показано «Геометрия и текстура». Разделение на части и 8K выключены. Видимость оставлена «Только для обмена». Использован авторизованный пользователем второй сеанс. В студию загружались только два изолированных PNG. Эта художественная реконструкция не атрибутирует предметы музею.

| Предмет | Исходный референс | Сетка из студии | Рабочая модель | Кредиты |
|---|---|---|---|---:|
| Ключ | [PNG](references/key.png) | [4 747 802 треугольника](raw/key.glb) | [26 500 треугольников](../../../src/assets/models/key.glb) | 45 |
| Корпус лупы | [PNG](references/loupe.png) | [4 999 378 треугольников](raw/loupe.glb) | [28 732 треугольника](../../../src/assets/models/loupe.glb) | 45 |

В аккаунте было 3970 кредитов, после ключа осталось 3925, после лупы 3880. Итого 90 из согласованных 180. Платных повторов не было. Выгруженные GLB содержали позиции и нормали без UV и растровых текстур. Новые UV и базовые PBR-материалы созданы локально. Карты износа, шероховатости и нормалей подключаются в Three.js. Стоимость подписки не учитывалась.

## Референсы

Входом для ImageGen служил [эскиз](../art/01-desk.png). При создании 3D-моделей в режиме Image to 3D использовались полученные PNG. В этом режиме текст дополнительно не вводился.

**Ключ**

> From the desk concept take ONLY the small simple vintage iron cabinet key at lower right. Make a separate isolated single-object studio asset photograph for 3D reconstruction. 3:2 aspect, key spanning 86% of width, diagonally from bottom left tip to upper right oval, almost straight orthographic overhead (12 degrees off the normal to show thickness). Preserve original plain open oval ring bow with a large true hole showing white through, short plain round cylindrical solid shank with simple turned collar rings, two distinct square cut teeth on a single rectangular bit near tip. Dark brown rubbed aged iron subtle patina fine scratches, realistic gently worn edges, nearly black, slight warm edge highlights. Very sharp focus and neutral diffuse even lighting. PURE WHITE seamless background no surface no cast shadow no words, no surroundings no labels no other objects. Not a decorative key.

**Корпус лупы**

> Extract just the one little freestanding dark brass photographic loupe from the bottom right of the reference. Create a full-frame isolated object studio photograph for 3D reconstruction. Blackened brass squat short hollow truncated cone flared wider at foot, thin worn golden brass foot beading, broad glossy rolled dull brass bezel on top, fine scuffing and mottled rubbed through black paint as in reference. Remove optical glass to leave an EMPTY hollow through aperture which we will glaze in Three.js. Look down at the top from about 38 degrees. Single optical housing only, its total height approx 72 percent of base diameter, no handles no brand no text no decoration. Perfectly pure white background. No supporting surface or cast shadow. Even soft studio light. Highly photoreal.

## Повторная подготовка из исходных GLB

Для сборки игры хватит готовых моделей в `src/assets/models`. Для новой обработки скачайте [исходные GLB](../release/README.md) командой `python -X utf8 scripts/release.py restore models`. Установите зависимости командой `npm ci`. Из корня проекта в PowerShell выполните следующие команды с Blender 5.3.1. Они не обращаются к Tripo и не требуют входа в аккаунт.

```powershell
foreach ($id in 'key','loupe') {
  node scripts/mesh.mjs $id
  & 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --factory-startup --python-exit-code 1 --python scripts/finish.py -- $id
}
npm run build
```

[Скрипт упрощения](../../../scripts/mesh.mjs) использует Meshoptimizer. Он рассчитан на сохранённые однокомпонентные GLB из Tripo. В [скрипте Blender](../../../scripts/finish.py) ключ выровнен вдоль X и приведён к длине 107 мм. Основание лупы диаметром 71 мм выровнено по горизонтали. На ободках лупы сетка разрезана по границе материалов. В обеих сетках после обработки 0 неманифолдных рёбер. Центры вращения находятся в середине ограничивающих параллелепипедов. Масштаб постановочный.

В [metal.ts](../../../src/metal.ts) заданы параметры износа. В [props.ts](../../../src/props.ts) добавлено отдельное выпуклое стекло. В рабочем режиме части одной текстуры плёнки выбираются по локальным координатам центра линзы с поправкой на перспективу. Линза не требует второго экземпляра фотографии или сетевого запроса.
