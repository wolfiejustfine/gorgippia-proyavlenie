"""Pack the verified offline game, a spoiler-safe gallery and a clean source snapshot."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape
import json, hashlib, re

out=Path('output/stone')
doc=Path('docs/proyavlenie')
app=out/'Проявление.html'
proof=doc/'qa-3d/stone/checks.json'
report=json.loads(proof.read_text('utf8'))
first=proof.with_name('first.json')
old=json.loads(first.read_text('utf8'))
assert old['sha256']==report['sha256'] and old['checks'] and not old['errors']
second=proof.with_name('second.json')
other=json.loads(second.read_text('utf8'))
assert other['sha256']==report['sha256'] and other['checks'] and not other['errors']
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert report['sha256']==digest(app) and report['checks'] and not report['errors'], 'Run verify-stone.mjs on this build.'
html=app.read_text('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
# Use the typography, controls and image viewer from the other exhibition volumes.
template=Path('scripts/tools-gallery.html').read_text('utf8')
head=template[:template.index('</style>')].replace('@FONTS@',fonts).replace('Искусство наблюдения','Последний камень')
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
credit="""<p class="source">Фотографии с Wikimedia Commons. <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_archaeological_site_of_Gorgippia_P5020637_2350.jpg">Двор заповедника</a> · Alexxx1979, 2 мая 2021 года, уменьшенная копия WebP. <a href="https://commons.wikimedia.org/wiki/File:Crypt_of_Heracles_%28Gorgippia%29_-_fresco_Apples_by_shakko.jpg">Фрагмент росписи склепа Геракла</a> · Photo: Wikipedia / Shakko (Sofia Bagdasarova), 2015. Оба снимка распространяются по лицензии <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Часть кадра может скрываться под краями рамки.</p>
<p class="source">Версия для рабочего просмотра. Условия публичного использования музейных фотографий из «Двух Неоклов» предстоит согласовать с правообладателями.</p>"""
gallery=head+header+"""<main><small>Коробка III &nbsp; / &nbsp; 1997–2006</small><h1>Последний камень</h1>
<p>Во двор будущего заповедника привезли последний камень. Кто сохранил рассказ об этом дне? На столе лежат две фотографии и одна подпись. Кадры открываются крупнее по нажатию. Разгадка спрятана в конце галереи.</p>"""
gallery+=figure('cabinet','В кабинете три самостоятельных расследования. Их можно открыть в любом порядке.')
gallery+='<section><small>01 &nbsp; / &nbsp; Папка из архива</small><h2>Подпись уже набрана</h2>'
gallery+=grid(('case','Корешок III. Крышка поднята, папку можно вынуть за край.'),('draft','Грифель оставляет след прямо на черновой подписи.'),('desk','Рабочий стол с фотографией двора, сборником и конвертом.',True))+'</section>'
gallery+='<section><small>02 &nbsp; / &nbsp; Детали</small><h2>Фрагмент росписи</h2>'
gallery+=grid(('lens','Фрагмент под лупой.'),('ruler','Линейка на отпечатке. Размеры самого экспоната по нему определить нельзя.'),('trace','На кальке остаются штрихи. Лист можно перенести к другому снимку.'),('fresco','Фотографию сделали на выставке в Государственном историческом музее.'))
gallery+='<div class="phones">'+figure('mobile-desk','Снимок двора. Сенсорное управление.')+figure('mobile-fresco','Снимок росписи крупным планом.')+'</div></section>'
gallery+='<details><summary>Посмотреть документы и разгадку</summary><p>Здесь можно прочитать оборот фотографии, заглянуть под закладку и посмотреть на готовый разворот.</p>'
gallery+=grid(('verso','Сведения о съёмке на обороте.'),('title','Титульный лист. Игровая вёрстка по музейному изданию.'),('page9','Последнее слово не помещается на странице.'),('bookmark','При боковом свете от закладки падает тень.'),('page10','Текст под вынутой закладкой.'),('biography','Рядом две записи об одной сотруднице музея.'),('album','Четыре даты и черновик с карандашной правкой.',True),('comparison','При сверке роспись оказывается рядом со строкой очерка.'),('signature','Подпись к событию и имена.'),('result','Третий разворот юбилейного альбома.',True))
gallery+='<div class="phones">'+figure('mobile-album','Заполнение дат касанием.')+figure('mobile-result','Готовая страница в портретной ориентации.')+'</div></details>'
gallery+=credit+'</main>'+footer+viewer
assert sorted(screens)==sorted(report['screens'])
(out/'Галерея.html').write_text(gallery,'utf8')
guide=head+header.replace('Ведущему.html">Ведущему','Галерея.html">Галерея')+"""<main><small>Ведущему &nbsp; / &nbsp; Третье десятилетие</small>
<h1>Последний камень</h1>
<article><p>Для локального просмотра откройте <a href="Проявление.html">кабинет</a> в Chrome или Edge с поддержкой WebGL 2. Для самой игры достаточно файла «Проявление.html». Выберите корешок <strong>III</strong> или кнопку <strong>Последний камень</strong>. Начинать можно с любой из трёх коробок.</p>
<h3>С чего начать разговор</h3>
<p>«Для юбилейного альбома уже набрали подпись. Вы бы отправили её в печать? Что захотелось бы проверить?»</p>
<p>Дайте гостю выбрать первый предмет. Если он сразу отложил один из снимков, можно спросить, какую деталь он заметил. Если он читает, дайте ему дочитать. В игре нет таймера.</p>
<h3>Как работать с бумагами</h3>
<p>Ярлык перемещает лист, двойное нажатие приближает. Уголок переворачивает фотографию или страницу. Закладку можно вытащить, приложить к снимку и вернуть. Кнопка «Рядом» позволяет выбрать любые два документа.</p>
<p>Свет лампы можно направить сбоку. Лупа увеличивает детали, линейка измеряет отпечаток. Попробуйте зачеркнуть несколько слов на черновике. Правка сохранится на пробной странице альбома. Есть калька, ластик и лист пометок.</p>
<p>Даты на прозрачных полосках меняются нажатием. Полоски переносятся на книгу или фотографию. В альбоме можно перетащить дату, выбрать поле и карточку по очереди либо воспользоваться цифрами 1–4. Вторая сторона открывается кнопкой «К подписи». Проверка происходит по просьбе посетителя.</p>
<h3>Следующий посетитель</h3>
<p>Откройте блокнот в нужной коробке, нажмите «Начать заново» и подтвердите сброс. Два других дела сохранятся. Если браузер запрещает хранение, записи доступны до закрытия страницы.</p></article>
<details><summary>Открыть решение и источники</summary><article>
<ol><li>Первый наряд-заказ на архитектурный надзор за разборкой склепа подписали 8 сентября 1975 года. Слова на страницах 9 и 10 составляют одно предложение.</li>
<li>3 октября 1975 года во двор будущего заповедника привезли последний камень пола склепа Геракла. В 2000 году Анапский археологический музей выпустил сборник. Год написания очерка мы не знаем.</li>
<li>Двор снят 2 мая 2021 года. Фотография росписи сделана в 2015 году на выставке в Москве. Для рамки события выберите «Без снимка». В этой папке нет фотографии самой перевозки.</li>
<li>Зоя Николаевна Лемякина тогда возглавляла музей. Она же написала воспоминания. Имя человека, который вёз камень, в них не указано.</li></ol>
<p>В зале предложите гостю найти любой фрагмент росписи склепа Геракла и описать одну видимую деталь. Точное совпадение с фотографией из Москвы не требуется. Красная закладка открывает прежнюю версию «Тайны золотого листа».</p>
<h3>Где прочитать об этом</h3>
<p><a href="https://museumanapa.ru/wp-content/uploads/2021/07/Горгиппийский-сборник.-2000-г.-2.pdf#page=8">З. Н. Лемякина. «О чем не писали в отчетах…»</a>, «Горгиппийский сборник», Анапа, 2000, печатные страницы 4, 9–10. В игре сохранён перенос одного слова. Отрывки отмечены как пересказ, цитата выделена. Книга и письмо оформлены для игры.</p>
<p><a href="https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/">Биография Зои Лемякиной</a> на сайте Музея Фелицына и <a href="https://museumanapa.ru/экспозиция-античный-город-горгиппи/">описание экспозиции</a> Анапского археологического музея.</p>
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

pack(Path('output/Проявление-Последний-камень.zip'),[app,out/'Галерея.html',out/'Ведущему.html',*[out/'views'/f'{s}.jpg' for s in screens]],out)
src=[p for p in Path('src').rglob('*') if p.is_file()]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[doc/name for name in ['stone.md','neokl.md','street.md','five-investigations.md','tools.md','desk.md','scenario.md','mystery.md']]+[proof,first,second]
pack(Path('output/Камень-исходники.zip'),src)
