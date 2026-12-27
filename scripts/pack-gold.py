"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/gold')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/gold/checks.json'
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
timing=proof.with_name('timing.json')
speed=json.loads(timing.read_text('utf8'))['versions']
assert speed['gold']['sha256']==report['sha256']
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-gold.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Тайна золотого листа')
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
credit="""<p class="source">Модель листа, обе обложки, документы и этикетка созданы для игры. В галерее показаны кадры автономной сборки. Для публичного показа и распространения фотографий из второй коробки предстоит согласовать условия с правообладателями.</p>"""
gallery=head+header+"""<main><small>Коробка IV &nbsp; / &nbsp; 2007–2016</small><h1>Тайна золотого листа</h1>
<p>«Лист от венка из склепа Геракла». Такую подпись оставил редактор юбилейного альбома. Какие слова вы бы проверили? Любой кадр можно рассмотреть крупнее. Разгадка скрыта в конце галереи.</p>"""
gallery+=figure('cabinet','Четыре расследования в кабинете археолога. Начать можно с любого.')
gallery+='<section><small>01 &nbsp; / &nbsp; В архиве</small><h2>Пять вкладок одной папки</h2>'
gallery+=grid(('case','Коробка IV. Папку можно вытянуть за выступающий край.'),('folder','На обложке имена Андрея Новичихина и Ольги Галут. Условное оформление книги.'),('desk','Рабочий стол с материалами всех пяти вкладок и листом заметок.',True))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; Рельеф</small><h2>След на металле</h2>'
gallery+=grid(('glass-front','Под лупой видны жилки на лицевой стороне модели.'),('glass-back','Оборот листа при боковом свете.'),('lamp-off','Лампу можно выключить и сравнить освещение.'),('glass-inventory','Стекло над расчищенной строкой описи.'))
gallery+='<div class="phones">'+figure('mobile-folder','Папка в портретной ориентации.')+figure('mobile-leaf','Лупа над образцом на сенсорном экране.')+'</div></section>'
gallery+='<section><small>03 &nbsp; / &nbsp; На столе</small><h2>Две длины</h2>'
gallery+=grid(('glass-book','Запись в обмерной книжке.'),('measure-a','Линейка у верхнего контура.'),('measure-b','Та же линейка у нижнего контура.'),('pencil','На повёрнутой бумаге остался след грифеля.'),('eraser','Ластик снимает часть линии.'),('combined','Лупа, линейка и карандаш на одном чертеже.'),('trace','Рабочая калька со штрихами посетителя.'),('beside','План и снятая с него калька рядом.'))+'</section>'
gallery+='<section><small>04 &nbsp; / &nbsp; Источники</small><h2>Две закладки</h2>'
gallery+=figure('library','В какую книгу вернуть каждую закладку? Условные обложки двух изданий.')+'</section>'
gallery+='<details><summary>Посмотреть примерки и разгадку</summary><p>Здесь видны записи посетителя, его рабочая версия и готовая этикетка.</p>'
gallery+=grid(('bands','Попытка разложить листья на лентах.'),('cloth','Тот же набор на ткани.'),('notebook','В блокноте можно сохранить личное предположение.'),('draft','Черновик перед сверкой. В нём ещё есть противоречия.'),('result-bands','Четвёртый разворот с первой прозрачной страницей.',True),('result','Тот же разворот со второй примеркой.',True))
gallery+='<div class="phones">'+figure('mobile-books','Касание обложки возвращает закладку.')+figure('mobile-result','Готовая страница в портретной ориентации.')+'</div></details>'
gallery+=credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens']),set(screens)^set(report['screens'])
(out/'Галерея.html').write_text(gallery,'utf8')
guide=head+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Ведущему &nbsp; / &nbsp; Четвёртое десятилетие</small>
<h1>Тайна золотого листа</h1>
<article><p>Откройте <a href="Проявление.html">кабинет</a> в Chrome или Edge с поддержкой WebGL 2. Для самой игры достаточно файла «Проявление.html». На полке можно взять коробку <strong>IV</strong> или выбрать дело по названию. Прохождение занимает около семи минут. Время в игре не ограничено.</p>
<h3>С чего начать разговор</h3>
<p>«Редактор написал подпись для витрины. Вы готовы её напечатать? Какое слово вам захотелось проверить первым?»</p>
<p>Дайте гостю выбрать любую вкладку. Если он сразу берёт книгу, оставьте ему время на чтение. Если крутит лист под лампой, можно спросить, что видно на обороте. Письмо редактора и подсказки открываются по желанию.</p>
<h3>Почему в кабинете две книги</h3>
<p>В 2015 году Анапский археологический музей выпустил переработанный альбом-каталог «Золото Горгиппии». Его авторы — Андрей Новичихин и Ольга Галут. В библиографической записи Новичихин указан как заместитель руководителя музея по научной работе. В этом деле посетитель пробует себя в роли составителя музейной этикетки.</p>
<p>Для научной сверки редактор юбилейного альбома взял и более позднюю работу Екатерины Алексеевой. Эти две книги разделяют шесть лет. Вопрос о том, опубликован ли именно этот набор листьев в издании 2015 года, остаётся открытым.</p>
<h3>Если нужна помощь с управлением</h3>
<p>Через «Папку» можно взять следующий материал. Всё уже выбранное остаётся на столе. Потяните ярлык, чтобы передвинуть лист. Дважды коснитесь ярлыка для увеличения. Уголок поворачивает лист. «Рядом» показывает пару предметов. Кнопка с вопросительным знаком открывает управление столом.</p>
<p>У лупы есть обод, у лампы поворачивается плафон, у линейки есть кнопки точного приложения. Грифель оставляет штрихи на обмерном листе, кальке и в собственных пометках. Ластик стирает графит. Кисть снимает пыль с копии описи. Разделить листья между лентами можно рукой или ползунком.</p>
<p>В альбоме выберите строку и один из вариантов подписи. На обороте выберите закладку и обложку. Карточку или закладку также можно перетащить. Сверка начинается только по просьбе посетителя.</p>
<h3>Следующий посетитель</h3>
<p>Откройте блокнот в нужном деле и подтвердите «Начать заново». Остальные дела сохранятся. Если браузер запрещает хранение, записи останутся только в открытой вкладке.</p></article>
<details><summary>Разгадка и научные основания</summary><article>
<h3>Какие слова выдержали проверку</h3>
<ol><li>Три лопасти и оттиск жилок совпадают с золотыми трилистниками. В полевой описи под № 8 указано 26 листьев. Номер относится к полевому учёту.</li>
<li>Контур А даёт 13 см на копии. Это крышка длиной 260 см. Контур Б даёт 12,2 см. Это каменный ящик длиной 244 см. Масштаб 1 к 20 относится только к обмерному листу.</li>
<li>Серебряный кубок, длина ящика и совмещённые подписи на плане указывают на саркофаг № 1 скального склепа II-75. Расписной склеп Геракла находится рядом.</li>
<li>Положение предметов нарушилось, когда вычерпывали глину. Возможны две ленты по 13 листьев или покрывало. Своё предпочтение гость может записать в блокнот.</li>
<li>Закладка «Музейный альбом-каталог» возвращается в книгу 2015 года, закладка «Обмеры ящика» — в исследование 2021 года.</li></ol>
<p>Если доступна выставка золотых изделий, предложите сравнить две этикетки. Как различаются сведения о материале и о назначении предмета? Место хранения каждого листа и показ именно этих предметов требуют подтверждения музея.</p>
<h3>Источники</h3>
<p><a href="https://kerchmuseum.ru/ru/publish/novye-izdaniya-muzeev-rossii-1.html">Библиография, пункт 6</a>. А. Новичихин, О. Галут. «Золото Горгиппии». Краснодар, Анапа, 2015.</p>
<p>Е. М. Алексеева. <a href="https://archaeolog.ru/el-bib/el-cat/el-books/el-books-2021/alekseeva-2021">«Некрополь античного города Горгиппии»</a>. ИА РАН, 2021. <a href="https://archaeolog.ru/media/books_2021/alekseeva_2021.pdf#page=183">Печатные страницы 182–183</a>, рисунки 104–106. Для просмотра публикаций нужен интернет.</p>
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

pack(Path('output/Проявление-Тайна-золотого-листа.zip'),[app,out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['gold.md','stone.md','neokl.md','street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof,first,second,third,timing]
pack(Path('output/Золото-исходники.zip'),src)
