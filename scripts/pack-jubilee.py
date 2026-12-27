"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/jubilee')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/jubilee/checks.json'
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
fifth=proof.with_name('fifth.json')
restoration=json.loads(fifth.read_text('utf8'))
assert restoration['sha256']==report['sha256'] and restoration['checks'] and not restoration['errors']
timing=proof.with_name('timing.json')
speed=json.loads(timing.read_text('utf8'))['versions']
assert speed['jubilee']['sha256']==report['sha256']
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-jubilee.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Общий снимок')
head+="""
h3{font:500 clamp(26px,2.4vw,47px)/1.08 var(--serif);margin-bottom:.55em}
article{max-width:780px;padding:1.75em 0}
article p{max-width:72ch;margin:.4em 0 1.1em}
article strong{color:var(--ivory)}
article ol{padding-left:1.3em}article li{margin:.65em 0}
.source{font-size:.87em;margin:2.5em 0 3em;max-width:86ch}
@media(min-width:741px){.phones{grid-template-columns:1fr 1fr}.phones:has(figure:nth-child(4)){grid-template-columns:repeat(4,1fr)}.phones img{height:min(64vw,75vh)}}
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
# All views are captured from this specific build. Include illustrations
# from the other cases so the host can also inspect the shared equipment.
previous=[]
def earlier(chapter, name, label):
    path=Path('.qa/jubilee')/chapter/'views'/f'{name}.jpg'
    other=json.loads(proof.with_name(chapter+'.json').read_text('utf8'))
    assert name in other['screens'] and path.is_file()
    target=chapter+'-'+name
    (out/'views'/f'{target}.jpg').write_bytes(path.read_bytes())
    previous.append(target)
    return (target,label)

credit="""<p class="source">Внутренний просмотр. Оба кадра репетиции созданы с помощью ImageGen. Люди в кадре вымышлены. Рисунок протомы создан для игры по описанию, линии настоящих изломов на нём не показаны. Источник снимка одной из находок — пресс-служба Анапского археологического музея, <a href="https://bloknotanapa.ru/news/v-arkheologicheskiy-muzey-anapy-peredany-unikalnye-1572724">«Блокнот Анапа»</a>. Фотографии Неокла опубликованы в <a href="https://museumanapa.ru/статуя-правителя/">статье Андрея Новичихина</a>. До публичного показа и распространения необходимо согласовать использование музейных снимков из дел II и V.</p>"""
credit+="""
<p class="source">В первом деле использована <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_ancient_city_of_Gorgippia_%28archaeological_site%29.jpg">фотография Александра Байдукова</a> от 28 августа 2017 года. Снимок двора в третьем деле и финале принадлежит <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_archaeological_site_of_Gorgippia_P5020637_2350.jpg">Alexxx1979</a>, 2 мая 2021 года. Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Для игры изменены масштаб и формат, у первой фотографии также тон и кадрирование. Производные фотографий доступны на тех же условиях. В третьем деле передан фрагмент <a href="https://museumanapa.ru/wp-content/uploads/2021/07/Горгиппийский-сборник.-2000-г.-2.pdf#page=9">очерка Зои Лемякиной</a> из «Горгиппийского сборника» 2000 года.</p>"""

gallery=head+header+"""<main><small>Юбилейный альбом &nbsp; / &nbsp; 1977–2027</small><h1>Общий снимок</h1>
<p>Кого позвать на юбилейный снимок Горгиппии? В кабинете есть пять коробок. На каждой стоит десятилетие из истории заповедника. Выберите, с какой начать знакомство.</p>"""
gallery+=figure('cabinet','Кабинет археолога. В юбилейный альбом можно заглянуть с порога.')
gallery+='<section><small>01 &nbsp; / &nbsp; У стола</small><h2>Пять коробок</h2>'
gallery+=grid(earlier('first','chest','I · Улица под ногами. Что лежит в шкатулке?'),earlier('second','lens','II · Два Неокла. Гривна под лупой.'),earlier('third','page9','III · Последний камень. Страница «Горгиппийского сборника».'),earlier('fourth','glass-back','IV · Тайна золотого листа. Рельеф оборота модели при боковом свете.'),earlier('fifth','desk','V · Почти невидимый шов. Стол с материалами пятой коробки.'),earlier('fifth','tracing','Линия карандаша на кальке. Здесь можно оставить свою версию.'))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; В альбоме</small><h2>Место для вашего снимка</h2>'
gallery+=grid(('empty','У нового посетителя пустые вкладки. На каждой можно открыть своё дело.',True),('yard','Двор заповедника в мае 2021 года. Кого хочется позвать на общий снимок?'),('camera','В видоискателе два способа спуска. Можно сколько угодно раз переснимать.'))+'</section>'
gallery+='<details><summary>Посмотреть заполненный альбом и развязку</summary><p>Дальше видны решения, образцы записей и оба кадра постановочной репетиции.</p>'
gallery+=grid(('demo','Показ ведущего. Все пять страниц доступны без прохождения, личные записи скрыты.'),('album','Альбом посетителя. На полях крупно показана кладка стены.'),('neokl','Два портрета Неокла. Подпись зависит от чтения, выбранного во втором деле.'),('gold','Одна из двух примерок. На покрывале разложены 26 золотых листьев.'),('packet','Конверт пятого дела ведёт к юбилейному альбому.'),('verso','На обороте отпечатка и в подписи к фотографии стоят разные имена.'),('last','Последним можно перевернуть любой из пяти отпечатков. По желанию посетитель достаёт запись из блокнота.',True),('names','Одно имя может соединять сразу несколько дел.'),('route','Остановки на прогулке по музею выбирает сам посетитель.'))
gallery+='<h2>Кто остался за кадром?</h2>'
gallery+=grid(('trial','Пробный снимок. Фотограф всё ещё у камеры.'),('timer','На автоспуске остаётся время встать рядом.'),('portrait','Репетиция общего снимка. Вымышленные персонажи. Место для юбилейного портрета сотрудников музея остаётся открытым.',True))
gallery+='<div class="phones">'+figure('mobile-cover','Выбор дела на телефоне.')+figure('mobile-album','Пятый разворот в показе ведущего.')+figure('mobile-camera','Репетиция на сенсорном экране.')+figure('mobile-portrait','Посвящение на экране телефона.')+'</div></details>'
gallery+=credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens']+previous),set(screens)^set(report['screens']+previous)
(out/'Галерея.html').write_text(gallery,'utf8')

guide=head.replace('<title>Общий','<title>Ведущему · Общий')+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Ведущему &nbsp; / &nbsp; 1977–2027</small>
<h1>Общий снимок</h1>
<p>«Вот улица под ногами. Сколько людей понадобилось, чтобы мы с вами могли по ней пройти?»</p>
<article>
<h3>Если перед вами посетитель</h3>
<p>Откройте «Проявление.html» в Chrome или Edge с WebGL 2. Интернет для игры не нужен. Предложите выбрать коробку. Дайте человеку время осмотреться и решить, стоит ли брать лупу, двигать лампу, измерять или рисовать. Можно уйти из незаконченного дела и вернуться.</p>
<p>«Юбилейный альбом» доступен с заставки, из меню и с готовых разворотов. На узком экране ищите значок книги. Нажмите на вкладку десятилетия или используйте стрелки и цифры 1–5. Пустая вкладка ведёт к расследованию. Кнопка «Из блокнота» показывает запись на текущей странице. На общем экране оставьте её закрытой, пока автор не захочет прочесть её вслух.</p>
<h3>Для встречи с коллективом</h3>
<p>Выберите <strong>«Юбилейный альбом» → «Показ ведущего»</strong>. Откроются пять готовых разворотов. Они хранятся отдельно от работы посетителя. Их можно листать и переворачивать. Кнопка «К своему делу» возвращает к реальному расследованию посетителя. Для выхода из демонстрации в личный альбом нажмите «Показ ведущего · Выйти».</p>
<p>Начните с двух разных десятилетий. Спросите, где встречается одно и то же имя. В разделе «Узнать имена» можно открыть связанные дела. Если осталось мало времени, перейдите прямо во двор.</p>
<h3>Когда пора идти в зал</h3>
<p>В «Моём маршруте» можно оставить одну остановку или собрать несколько. При печати и сохранении остаются вопросы к экспонатам. Для группы есть <a href="Маршрут.html">готовый маршрут из пяти остановок</a>. Перед прогулкой уточните, что доступно в экспозиции.</p>
<h3>После сеанса</h3>
<p>Передайте посетителю его маршрут. Выйдите из показа ведущего. Для следующего гостя в личном альбоме выберите «Новый посетитель». <strong>«Очистить пять дел» удаляет записи, рисунки и результаты всех пяти расследований и альбома на этом устройстве в текущем браузере.</strong> Отменить удаление после подтверждения нельзя. Архивная версия сохранится. Для сброса одного дела есть «Начать заново» в его блокноте.</p>
<p>Если сохранение запрещено, прогресс доступен только в текущем сеансе. При смене файла или браузера сохранения могут быть недоступны.</p>
</article><details><summary>Как провести финал · содержит развязку</summary><article>
<ol>
<li>В показе ведущего отведите примерно минуту на пять отпечатков. Пусть зритель сам выберет последний. На оборотах есть имена и сведения о работе людей. Обратите внимание, в каких главах появляется Зоя Лемякина.</li>
<li>Когда все пять отпечатков перевёрнуты, последний остаётся в центре. Откройте «Общий снимок». Перед вами двор 2 мая 2021 года. Переверните снимок и дайте зрителю подумать, кого он позвал бы на юбилей.</li>
<li>По желанию откройте «Репетицию съёмки». Здесь два постановочных изображения с вымышленными людьми. Дайте зрителю выбрать момент. «Спуск» оставляет пробный кадр. Пробу можно рассмотреть и повторить. Подсказки появляются только по запросу.</li>
<li>«С задержкой» даёт фотографу время встать в ряд. Можно сразу выбрать эту кнопку. Во время отсчёта Esc отменяет съёмку. Клавиша M управляет звуком. Камера устройства не используется.</li>
</ol>
<p>«Тем, кто оставался после экспедиции. И тем, кто открывает музей сегодня».</p>
<p>Список имён собран по материалам расследований. Для юбилейного портрета нужны согласованный снимок, дата и место съёмки, имя фотографа, имена и должности людей в кадре. До этого основной финал заканчивается фотографией двора.</p>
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

pack(Path('output/Проявление-Общий-снимок.zip'),[app,out/'Маршрут.html',out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['jubilee.md','seam.md','gold.md','stone.md','neokl.md','street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof,first,second,third,fourth,fifth,timing]
pack(Path('output/Юбилей-исходники.zip'),src)
