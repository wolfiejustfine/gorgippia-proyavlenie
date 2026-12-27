"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/street')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/street/checks.json'
report=json.loads(proof.read_text('utf8'))
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-street.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Улица под ногами')
head+="""
h3{font:500 clamp(26px,2.4vw,47px)/1.08 var(--serif);margin-bottom:.55em}
article{max-width:780px;padding:1.75em 0}
article p{max-width:72ch;margin:.4em 0 1.1em}
article strong{color:var(--ivory)}
article ol{padding-left:1.3em}article li{margin:.65em 0}
.source{font-size:.87em;margin:2.5em 0 3em;max-width:86ch}
@media(min-width:741px){.phones{grid-template-columns:1fr 1fr}.phones img{height:min(64vw,75vh)}}
</style></head><body>"""
head+='<template id="licenses">'+licenses+'</template>'
header='<header><small>Проявление · 50 лет Горгиппии</small><nav><a href="Ведущему.html">Ведущему</a><a href="Проявление.html" class="enter">Войти в кабинет</a></nav></header>'
credit="""<p class="source">В игре использован <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_ancient_city_of_Gorgippia_(archaeological_site).jpg">снимок античной улицы</a>. Александр Байдуков, Анапа, 28 августа 2017 года. Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Изменены кадрирование, тон и формат. Производные фотографии распространяются на тех же условиях.</p>"""
footer='<footer><small>Анапский археологический музей · Горгиппия</small><a class="enter" href="Проявление.html">Открыть «Улицу под ногами»</a></footer>'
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
gallery=head+header+"""<main><small>Коробка I &nbsp; / &nbsp; 1977–1986</small><h1>Улица под ногами</h1>
<p>Что связывает гостиницу «Магнолия» со снимком античной улицы? Откройте кабинет и составьте первую страницу юбилейного альбома. Здесь можно рассмотреть кадры одного из прохождений. Разгадка спрятана в конце.</p>"""
gallery+=figure('cabinet','Вечер в кабинете археолога. За окном Анапа.')
gallery+='<section><small>01 &nbsp; / &nbsp; Кабинет</small><h2>Папка из первой коробки</h2>'
gallery+=grid(('case','Коробка I. Первое десятилетие заповедника.'),('chest','Под крышкой шкатулки виден уголок снимка.'),('desk','Ключ, конверт «Магнолия» и хроника на столе.',True))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; Фотолаборатория</small><h2>Что попадёт в кадр</h2>'
gallery+=grid(('negatives','Три негатива с одного авторского снимка.'),('lab','Свет и тень проступают на мокрой бумаге.'),('tongs','Щипцы подхватывают край отпечатка.'),('crop','Первый отпечаток под рамкой.'))+'</section>'
gallery+='<section><small>03 &nbsp; / &nbsp; Инструменты</small><h2>Линия на кальке</h2>'
gallery+=grid(('trace','Карандашная линия остаётся на тех же камнях после расширения кадра.',True),('loupe','Лупа над отпечатком.'),('ruler','Линейка повёрнута на один градус.'),('lamp','Боковой свет над рабочим столом.',True))+'</section>'
gallery+='<details><summary>Посмотреть документы и разгадку</summary><p>Дальше видны содержание конверта, подписи и имена участников этой истории.</p>'
gallery+=grid(('envelope','Выписка из воспоминаний Зои Лемякиной.'),('chronicle','Третий лист музейной хроники.'),('album','Лицевая сторона страницы.'),('authors','Имена на обороте.'),('result','Готовый разворот с дополнительным снимком на полях.',True))
gallery+='<div class="phones">'+figure('mobile-print','Вторая проба в мобильном режиме.')+figure('mobile-result','Прохождение с общим видом без дополнительного кадра.')+'</div></details>'
gallery+=credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens'])
(out/'Галерея.html').write_text(gallery,'utf8')
guide=head+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Для ведущего &nbsp; / &nbsp; Первое десятилетие</small>
<h1>Улица под ногами</h1>
<article><p>Откройте <a href="Проявление.html">кабинет</a> в Chrome или Edge с WebGL 2. Нужен только файл «Проявление.html». На заставке выберите корешок <strong>I</strong> или <strong>Улица под ногами</strong>. Остальные корешки пока открывают более раннее дело о золотом листе.</p>
<h3>С чего начать разговор</h3>
<p>«Для выставки в Анапе нужна фотография древней улицы. Почему в коробке лежит конверт гостиницы „Магнолия“?»</p>
<p>Дайте посетителю время выбрать первый предмет. Если он рассматривает отпечаток, можно спросить, куда бы он пошёл по этим камням. Если читает документы, попросите показать, какая строчка изменила его версию.</p>
<h3>Если нужна помощь с управлением</h3>
<p>Потяните ярлык, чтобы переместить лист. Дважды нажмите на него для увеличения. Номер достаёт материал из стопки. Круглый уголок поворачивает его. Лупу, лампу, линейку и карандаш с ластиком можно взять рукой или выбрать на панели инструментов.</p>
<p>Кнопка «?» открывает управление. «Подсказка» сначала задаёт вопрос. В альбоме можно перенести карточку в карман или выбрать их по очереди. Для проверки есть «Сверить разворот». Обязательного рисунка, таймера и штрафов нет.</p>
<h3>Следующий посетитель</h3>
<p>На столе, в альбоме или на готовом развороте выберите <strong>Блокнот → Начать заново</strong> и подтвердите сброс. Откроется закрытая коробка. Сохранения прежних игр останутся на месте. Если браузер запретил хранилище, прогресс пропадёт при закрытии вкладки.</p></article>
<details><summary>Открыть решение для ведущего</summary>
<article><ol><li>Плёнка появится после открытия клапана. Для альбома нужен кадр, на котором мощение уходит вдаль между стенами. Можно проявить третью пробу или расширить первую либо вторую, потянув за зажим. Крупный план с точной подписью останется на полях.</li>
<li>Общая подпись — «Улица между постройками». «Магнолия» относится к проекту гостиницы. Заповедник создали в 1977 году. Год съёмки указан на обороте отпечатка — 2017.</li>
<li>Ирина Кругликова обосновала границы заповедной зоны. Екатерина Алексеева руководила раскопками. Зоя Лемякина участвовала в создании лапидария.</li></ol>
<p>После прохождения предложите гостям посмотреть с дорожки во дворе музея, где кончается мостовая и начинается дом.</p>
<p>Кабинет, конверт и документы на столе созданы для игры. В хронике и на готовой странице есть кнопка «Источники». Для перехода к публикациям понадобится интернет.</p>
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

pack(Path('output/Проявление-Улица.zip'),[app,out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof]
pack(Path('output/Улица-исходники.zip'),src)
