"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/seam')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/seam/checks.json'
report=json.loads(proof.read_text('utf8'))
first=proof.with_name('first.json')
old=json.loads(first.read_text('utf8'))
assert old['sha256']==report['sha256'] and old['checks'] and not old['errors']
second=proof.with_name('second.json')
other=json.loads(second.read_text('utf8'))
assert other['sha256']==report['sha256'] and other['checks'] and not other['errors']
third=proof.with_name('third.json')
prior=json.loads(third.read_text('utf8'))
assert prior['sha256']==report['sha256'] and prior['checks'] and not prior['errors']
fourth=proof.with_name('fourth.json')
leaf=json.loads(fourth.read_text('utf8'))
assert leaf['sha256']==report['sha256'] and leaf['checks'] and not leaf['errors']
timing=proof.with_name('timing.json')
speed=json.loads(timing.read_text('utf8'))['versions']
assert speed['seam']['sha256']==report['sha256']
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-seam.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Почти невидимый шов')
head+="""
h3{font:500 clamp(26px,2.4vw,47px)/1.08 var(--serif);margin-bottom:.55em}
article{max-width:780px;padding:1.75em 0}
article p{max-width:72ch;margin:.4em 0 1.1em}
article strong{color:var(--ivory)}
article ol{padding-left:1.3em}article li{margin:.65em 0}
.source{font-size:.87em;margin:2.5em 0 3em;max-width:86ch}
@media(min-width:741px){.phones{grid-template-columns:1fr 1fr}.phones:has(figure:nth-child(3)){grid-template-columns:repeat(3,1fr)}.phones img{height:min(64vw,75vh)}}
@media(max-width:740px){.phones figure:last-child:nth-child(odd){grid-column:span 2}}
</style></head><body>"""
head+='<template id="licenses">'+licenses+'</template>'
header='<header><small>Проявление · 50 лет Горгиппии</small><nav><a href="Ведущему.html">Ведущему</a><a href="Проявление.html" class="enter">Войти в кабинет</a></nav></header>'
footer='<footer><small>Анапский археологический музей · Горгиппия</small><a class="enter" href="Проявление.html">Войти в кабинет</a></footer>'
viewer=template[template.index('<dialog'):template.index('const light=')]+template[template.index('const dialog='):]
screens=[]
def figure(name,text,wide=False):
    screens.append(name)
    src='views/'+name+'.jpg'
    assert (out/src).is_file()
    cls=' class="full"' if wide else ''
    return f'<figure{cls}><a href="{src}"><img src="{src}" alt="{escape(text)}"></a><figcaption><span>{len(screens):02}</span>{escape(text)}</figcaption></figure>'
def grid(*pairs):
    return '<div class="grid">'+''.join(figure(*a) for a in pairs)+'</div>'
# All views are captured from this specific build. Include six illustrations
# from the other cases so the host can also inspect the shared equipment.
previous=[]
def earlier(chapter, name, label):
    path=Path('.qa/seam')/chapter/'views'/f'{name}.jpg'
    other=json.loads(proof.with_name(chapter+'.json').read_text('utf8'))
    assert name in other['screens'] and path.is_file()
    target=chapter+'-'+name
    (out/'views'/f'{target}.jpg').write_bytes(path.read_bytes())
    previous.append(target)
    return (target,label)

credit="""<p class="source">Внутренний просмотр. Рисунок протомы создан для игры по описанию, линии настоящих изломов на нём не показаны. Источник снимка одной из находок — пресс-служба Анапского археологического музея, <a href="https://bloknotanapa.ru/news/v-arkheologicheskiy-muzey-anapy-peredany-unikalnye-1572724">«Блокнот Анапа»</a>. Фотографии Неокла опубликованы в <a href="https://museumanapa.ru/статуя-правителя/">статье Андрея Новичихина</a>. До публичного показа и распространения необходимо согласовать использование музейных снимков из дел II и V.</p>"""
credit+="""
<p class="source">В первом деле использована <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_ancient_city_of_Gorgippia_%28archaeological_site%29.jpg">фотография Александра Байдукова</a> от 28 августа 2017 года. Снимок двора в третьем деле принадлежит <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_archaeological_site_of_Gorgippia_P5020637_2350.jpg">Alexxx1979</a>, 2 мая 2021 года. Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Для игры изменены масштаб и формат, у первой фотографии также тон и кадрирование. Производные фотографий доступны на тех же условиях. В третьем деле передан фрагмент <a href="https://museumanapa.ru/wp-content/uploads/2021/07/Горгиппийский-сборник.-2000-г.-2.pdf#page=9">очерка Зои Лемякиной</a> из «Горгиппийского сборника» 2000 года.</p>"""
gallery=head+header+"""<main><small>Коробка V &nbsp; / &nbsp; 2017–2026</small><h1>Почти невидимый шов</h1>
<p>Какая работа скрывается за спокойным лицом терракотовой богини? Откройте любой кадр, чтобы рассмотреть его крупнее. Готовый разворот спрятан в конце галереи.</p>"""
gallery+=figure('cabinet','Пять расследований в одном кабинете. Можно сразу открыть коробку V.')
gallery+='<section><small>01 &nbsp; / &nbsp; Конверт</small><h2>Что скрывает край бумаги?</h2>'
gallery+=grid(('case','Коробка V. Крышка поднята, папка ещё внутри.'),('sleeve','Из конверта видна лишь часть рисунка.'),('desk','Рабочий стол с материалами пятой коробки. Все четыре инструмента под рукой.',True),('verso','Как богиня держит накидку? Оборот рисунка.'),('press','Документальный снимок из публикации о двух похожих находках.'))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; Сравнение</small><h2>Складка за краем рамки</h2>'
gallery+=grid(('pair','Общий вид и три детали учебного рисунка лежат рядом.',True),('comparison','Лист можно сдвигать и поворачивать.'),('aligned','Головной убор и руки совпали. Рамки условны.'))
gallery+='<div class="phones">'+figure('mobile-desk','Конверт на экране телефона.')+figure('mobile-aligned','Примерка касанием.')+'</div></section>'
gallery+='<section><small>03 &nbsp; / &nbsp; Инструменты</small><h2>От лица к строчкам статьи</h2>'
gallery+=grid(('glass','Под лупой видна поверхность рисунка.'),('newsprint','Лупа над заголовком публикации.'),('light','Боковой свет. Изменилось освещение бумаги и стекла.'),('dark','Тот же вид при выключенной лампе.'),('rule','Линейка измеряет расстояния на листе. Рисунок выполнен без масштаба.'),('draft','Личную пометку из черновика можно увидеть в альбоме.'))+'</section>'
gallery+='<section><small>04 &nbsp; / &nbsp; Калька</small><h2>Карандашная версия</h2>'
gallery+=grid(('tracing','Предположение посетителя на прозрачном листе.'),('eraser','Ластик позволяет уточнить линию.'),('transfer','Тот же штрих на трёх деталях.'),('graphite','Собственные штрихи на световом столе. Их можно скрыть.'))+'</section>'
gallery+='<section><small>05 &nbsp; / &nbsp; В кабинете</small><h2>Первые четыре коробки</h2><p>Кадры из этой же версии кабинета. Видны материалы прежних расследований.</p>'
gallery+=grid(earlier('first','chest','I · Улица под ногами. В шкатулке.'),earlier('second','lens','II · Два Неокла. Гривна под лупой.'),earlier('third','page9','III · Последний камень. Страница «Горгиппийского сборника».'),earlier('fourth','glass-back','IV · Тайна золотого листа. Рельеф оборота модели при боковом свете.'),earlier('fourth','measure-a','Линейка на обмерной копии. Верхний контур.'),earlier('fourth','combined','Лупа, линейка и карандаш на одном листе.'))+'</section>'
gallery+='<details><summary>Посмотреть источники и развязку</summary><p>Дальше видны подписи и два варианта готового разворота.</p>'
gallery+=grid(('workshop','Что происходило в лаборатории? Пересказ публикации Полины Шляховой.'),('place','Место раскопок и музей, принявший находку.'),('question','Вопрос о цвете появляется только при сверке.'),('layout','Черновик альбома с тремя иллюстрациями.'),('credits','Места, имена и штрихи посетителя.',True),('flap-down','Ранний вид убран под клапан.'),('flap-up','Поднятый клапан.'),('result','Пятый разворот с двумя видами рядом.',True))
gallery+='<div class="phones">'+figure('mobile-cover','Выбор дела на телефоне.')+figure('mobile-layout','Вариант с двумя карточками.')+figure('mobile-result','Готовый разворот на телефоне.')+'</div>'
gallery+=grid(('hall','Жест рук можно поискать в экспозиции, если протома выставлена.'),('recorder','Два вопроса для будущей записи.'),('envelope','Конверт «Общий снимок».',True),('rehearsal','Постановочная репетиция автоспуска. Люди в этом кадре вымышлены.',True))+'</details>'
gallery+=credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens']+previous),set(screens)^set(report['screens']+previous)
(out/'Галерея.html').write_text(gallery,'utf8')
guide=head.replace('<title>Почти','<title>Ведущему · Почти')+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Ведущему &nbsp; / &nbsp; Пятое десятилетие</small>
<h1>Почти невидимый шов</h1>
<article><p>Выберите на полке корешок <strong>V</strong> или название расследования. Для <a href="Проявление.html">игры</a> достаточно одного файла «Проявление.html» и Chrome или Edge с поддержкой WebGL 2. Для просмотра галереи распакуйте весь комплект. На это дело в сценарии отведено около четырёх минут. В игре нет таймера.</p>
<h3>Как начать разговор</h3>
<p>«Что вы первым делом замечаете, когда смотрите на эту фигурку?» Дайте гостю самому вынуть рисунок, выбрать документ или взять инструмент. Если он хочет узнать, от кого пришла папка, на столе есть письмо.</p>
<p>Можно начать с альбома, вернуться к рисункам и изменить подпись. Свои догадки удобно проверять на кальке. Штрихи можно перенести между двумя листами, посмотреть на световом столе и стереть. Их положение игра не оценивает.</p>
<h3>Когда нужна помощь</h3>
<p>Вопросительный знак у края стола открывает управление. Конверт сдвигается за край с двумя полосками. Тот же жест заменяет кнопка «Вынуть». На световом столе лист поворачивается клавишей R, перемещается пальцем, мышью или стрелками. Кнопкой «Совместить» можно точно наложить детали на рисунок. В альбоме можно перенести карточку на строку или коснуться строки, затем карточки. Обе стороны разворота доступны с самого начала.</p>
<p>У кнопки <strong>Подсказка</strong> два уровня помощи. При первом нажатии гость получает предложение сравнить рисунки, при втором видит ориентиры. <strong>Сверить разворот</strong> проверяет только записи в альбоме. Если попросят, обсудите, по чему можно узнать о работе реставратора.</p>
<h3>После сеанса</h3>
<p>Для следующего гостя в пятом деле откройте «Блокнот» и подтвердите «Начать заново». У остальных коробок свои сохранения. Если браузер запретил запись, блокнот предупредит об этом. При переносе HTML на другой компьютер личные записи останутся в прежнем браузере.</p>
</article><details><summary>Разгадка и разговор в зале</summary><article>
<h3>Что попадает в альбом</h3>
<ol><li>Сначала видны фрагменты, в конце — протома в витрине. Между ними можно оставить изображение инструментов мастеров. Оба варианта оформления равноправны. Ранний вид остаётся рядом или уходит под клапан.</li>
<li>Об утраченных участках и гипсовых восполнениях известно из статьи. Оттенок отдельного места на рисунке не позволяет доказать, что там проходит шов.</li>
<li>В 2019 году предмет нашли у хутора Воскресенского. В Анапском археологическом музее над ним работали специалисты лаборатории. Художник-реставратор Полина Шляхова написала об этой работе.</li></ol>
<p>Если протома в зале, предложите найти её по жесту рук. Спросите, какую часть истории можно было бы упустить, видя только предмет за стеклом. На диктофоне оставлены два вопроса без записанных ответов. Конверт «Общий снимок» ведёт к постановочной репетиции автоспуска.</p>
<h3>Что можно подтвердить</h3>
<p><a href="https://museumanapa.ru/спасение-великой-матери-богов-истори/">Статья Полины Шляховой</a> от 11 декабря 2025 года описывает предмет и последовательность реставрации. Состояние экспозиции относится ко времени публикации. Учебная иллюстрация сделана по тексту. Окна на подвижном листе не воспроизводят форму настоящих обломков.</p>
<p>Музейная фотография на карточке поступления опубликована в <a href="https://bloknotanapa.ru/news/v-arkheologicheskiy-muzey-anapy-peredany-unikalnye-1572724">сообщении о двух протомах</a>. По подписи нельзя уверенно определить, какая из них показана. Для внешних ссылок нужен интернет.</p>
</article></details>"""+credit+'</main>'+footer+'</body></html>'
(out/'Ведущему.html').write_text(guide,'utf8')

def pack(target,files,base=Path('.')):
    paths={p.relative_to(base).as_posix():p for p in files}
    assert all(p.is_file() and '.private' not in p.parts for p in paths.values())
    with ZipFile(target,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
        for entry,path in sorted(paths.items()):
            z.write(path,entry)
    with ZipFile(target) as z:
        assert set(z.namelist())==set(paths) and z.testzip() is None
        for entry,path in paths.items():
            assert z.read(entry)==path.read_bytes()
    print(target,len(paths),'files',target.stat().st_size,'bytes')

pack(Path('output/Проявление-Почти-невидимый-шов.zip'),[app,out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['seam.md','gold.md','stone.md','neokl.md','street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof,first,second,third,fourth,timing]
pack(Path('output/Шов-исходники.zip'),src)
