"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/neokl')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/neokl/checks.json'
report=json.loads(proof.read_text('utf8'))
first=proof.with_name('first.json')
old=json.loads(first.read_text('utf8'))
assert old['sha256']==report['sha256'] and old['checks'] and not old['errors']
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-neokl.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Два Неокла')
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
footer='<footer><small>Анапский археологический музей · Горгиппия</small><a class="enter" href="Проявление.html">Открыть «Два Неокла»</a></footer>'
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
credit="""<p class="source">Для рабочего просмотра. Фотографии из публикаций Анапского археологического музея <a href="https://museumanapa.ru/статуя-правителя/">«Статуя правителя Горгиппии»</a> и <a href="https://museumanapa.ru/небо-горгиппии/">«Небо Горгиппии»</a>. Перед публичным показом и распространением условия использования снимков нужно согласовать с правообладателями.</p>"""
gallery=head+header+"""<main><small>Коробка II &nbsp; / &nbsp; 1987–1996</small><h1>Два Неокла</h1>
<p>На обоих снимках один человек. Какой из этих кадров снят в Анапе? Фотографии можно открыть крупнее и листать стрелками. Подписи и разгадка находятся в закрытом разделе.</p>"""
gallery+=figure('cabinet','Две первые истории можно открыть в любом порядке.')
gallery+='<section><small>01 &nbsp; / &nbsp; Из архива</small><h2>Одна подпись на двоих</h2>'
gallery+=grid(('case','Коробка II открыта. Папку можно вытянуть за край.'),('label','Этикетку можно свободно перекладывать между отпечатками.'),('desk','Два портрета, этикетка, досье, фотография зала и калька.',True))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; За рабочим столом</small><h2>Украшение на шее</h2>'
gallery+=grid(('collars','Сходство легче заметить, если поставить снимки рядом.',True),('lens','Лупа увеличивает подвеску на втором отпечатке.'),('ruler','Линейка помогает сравнить пропорции.'),('light','Боковой свет настольной лампы.'),('study','На четвёртом листе досье есть ещё один ракурс.'),('trace','Эти три штриха перенесены на кальке со снимка Б на снимок А.',True))+'</section>'
gallery+='<section><small>03 &nbsp; / &nbsp; В музее</small><h2>Поднять взгляд</h2>'
gallery+=grid(('hall','Статуя, витрина с монетами и зал экспозиции.'),('sky','Взгляд вверх по тому же снимку.'))
gallery+='<div class="phones">'+figure('mobile-portrait','Рабочий стол на узком экране.')+figure('mobile-sky','Звёздный потолок в мобильном режиме.')+'</div></section>'
gallery+='<details><summary>Посмотреть документы и разгадку</summary><p>Здесь видны подписи к полным снимкам, записи в досье и готовый разворот.</p>'
gallery+=grid(('sources','Оба паспарту подняты. Цветные снимки и музейные подписи.',True),('file','Биографическая выписка.'),('fold','Два чтения имени в сгибе папки.'),('album','Лицевая сторона страницы.'),('people','Имена на обороте.'),('result','Готовый разворот юбилейного альбома.',True),('mobile-result','Прохождение на телефоне без дополнительного эпизода с именем.',True))
gallery+='</details>'+credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens'])
(out/'Галерея.html').write_text(gallery,'utf8')
guide=head+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Ведущему &nbsp; / &nbsp; Второе десятилетие</small>
<h1>Два Неокла</h1>
<article><p>Для локального просмотра откройте <a href="Проявление.html">кабинет</a> в Chrome или Edge с WebGL 2. Нужен один файл «Проявление.html». Выберите корешок <strong>II</strong> или кнопку <strong>Два Неокла</strong>. Начать можно и с первой коробки. Каждая история самостоятельна.</p>
<h3>О чём спросить гостя</h3>
<p>«На обоих снимках один человек. Для юбилейного альбома нужен кадр из нашего зала. Какой вы выберете?»</p>
<p>Подождите, какой предмет гость возьмёт первым. Дайте ему приложить этикетку к любому отпечатку. Если захочется обсудить выбор, спросите, какая деталь убедила его больше всего и как можно проверить догадку.</p>
<h3>Как помочь с управлением</h3>
<p>Ярлык перемещает лист, двойное нажатие приближает. Латунный зажим поднимает паспарту. Кнопка «Оба фото» кладёт два отпечатка рядом. Кальку можно переносить с одного портрета на другой вместе со штрихами. Доступны лупа, лампа, линейка, карандаш и ластик.</p>
<p>На столе лежат досье и снимок экспозиции. Листы переворачиваются за уголок. Фотографию зала можно двигать по вертикали. Увеличенный вид доступен также с готового разворота.</p>
<p>На каждой стороне альбома переносите карточки в карманы или выбирайте их по очереди нажатием. Полоску с годом можно примерить с обеих сторон. Игра проверяет записи только по просьбе посетителя.</p>
<h3>Следующий посетитель</h3>
<p>Откройте <strong>Блокнот → Начать заново</strong> и подтвердите сброс. Очистится только текущее дело. При запрете хранения записи останутся до закрытия страницы.</p></article>
<details><summary>Открыть решение для ведущего</summary>
<article><ol><li>Снимок А сделан в Анапе, Б — в Москве. На обоих изображениях можно найти гривну. Материал определяется по сведениям из публикации.</li>
<li>В Анапе в 1939 году обнаружили мраморную статую. Её передали в московский ГМИИ имени А. С. Пушкина. В Анапе представлена гипсовая копия.</li>
<li>На обороте 1996 год относится к экспозиции. Год съёмки оставьте пустым. В создании нового зала участвовала Зоя Лемякина. Андрей Новичихин писал о надписи. Директор Т. В. Смаглюк пригласила Лемякину вернуться в музей в 1992 году.</li>
<li>В сгибе папки сохранились два чтения имени отца. Ранний вариант «Геродор» можно заменить на «Мойродор». Этот эпизод проходить необязательно.</li></ol>
<p>После прохождения предложите гостю найти подвеску на шее Неокла, а затем поднять голову и поискать две Медведицы.</p>
<p>Биография опубликована <a href="https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/">музеем Фелицына</a>. Письмо и игровые карточки придуманы для расследования. Вид зала относится к более поздней публикации. Даты установки копии и съёмки по этим материалам не установлены.</p>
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

pack(Path('output/Проявление-Два-Неокла.zip'),[app,out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['neokl.md','street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof,first]
pack(Path('output/Неокл-исходники.zip'),src)
