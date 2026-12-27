"""Make the director's book, recording copy, gallery and two verified offline ZIP files."""
from pathlib import Path
import re, json, hashlib, sys, shutil
from zipfile import ZipFile, ZIP_DEFLATED
from html import escape

out=Path('output/director')
doc=Path('docs/proyavlenie')
reports=doc/'qa-3d/director'
app=out/'Проявление.html'
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p: p.read_text('utf8')
load=lambda p: json.loads(read(p))
score=load(Path('src/director/score.json'))
shots,voice,chapters,sounds,dur=[score[k] for k in ('shots','voice','chapters','sounds','duration')]
for seq in (shots,voice,chapters,sounds):
    assert all(0<=a[0]<b[0]<dur for a,b in zip(seq,seq[1:]))
assert all(a<b and b<=(voice[i+1][0] if i+1<len(voice) else dur) for i,(a,b,_) in enumerate(voice))
assert set(a for a,n in chapters)<=set(s[0] for s in shots)
assert len(shots)==len(set(s[2] for s in shots))
def time(t):
    m,s=divmod(round(100*t),6000)
    return f'{m:02}:{s//100:02}'+(f',{s%100:02}'.rstrip('0') if s%100 else '')
def srt(t):
    return '00:'+time(int(t))+f',{round((t-int(t))*1000):03}'
def save(name,text):
    (out/name).write_text(text,encoding='utf8')
html=read(app)
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',html.split('<style>',1)[1].split('</style>',1)[0]))
assert 'base64' in fonts
licenses=html.split('<template id="licenses">')[1].split('</template>')[0]
template=read(Path('scripts/tools-gallery.html'))
head=template[:template.index('</style>')].replace('@FONTS@',fonts)
head+="""
nav{flex-wrap:wrap;gap:1em 1.6em}
h1{font-size:clamp(42px,5.75vw,94px);max-width:22ch;text-wrap:balance}
h2{font-size:clamp(33px,4vw,60px);text-wrap:balance}
h3{font:600 clamp(26px,2.1vw,43px)/1.08 var(--serif);margin:.3em 0}
p{max-width:71ch}strong{color:var(--ivory)}
article{border-top:1px solid #66503780;padding:1.55em 0;break-inside:avoid}
article p{margin:.44em 0}
time,.num{font-variant-numeric:tabular-nums;color:var(--gold);white-space:nowrap;letter-spacing:.025em}
.scene{display:grid;grid-template-columns:14em 1fr;gap:3vw;max-width:89em}
.scene>div:first-child small{display:block;font-size:.73em;padding-bottom:.42em}
.scene table{font:inherit;width:100%;border-spacing:0 .4em}
.scene th{text-align:left;font-size:.86em;width:8.3em;font-weight:400;color:var(--gold);vertical-align:baseline}
.scene td{vertical-align:baseline}
blockquote{margin:.6em 0 0;padding:.3em 1.2em;border-left:1px solid var(--gold);max-width:69ch}
blockquote time,.line small{font-size:.77em;display:block;letter-spacing:.05em}
blockquote+blockquote{margin-top:0}
.line{display:grid;gap:1.5em;grid-template-columns:12em 1fr;max-width:74em;padding:1.06em 0}
.listen{background:#1b130f;position:sticky;bottom:0;display:flex;align-items:center;gap:1.6em;border-top:1px solid var(--stroke);padding:.62em 1em;z-index:2}
.listen audio{width:min(42em,100%);height:44px}
.listen label{display:flex;align-items:center;margin-left:auto;gap:.45em;font-size:.92em;color:var(--gold);white-space:nowrap;cursor:pointer}
.listen input{accent-color:var(--gold);height:1.18em;width:1.18em;margin:0}
.listenError{color:var(--ivory);font-size:.85em;background:#1b130f;padding:1em;position:absolute;bottom:100%;left:0;right:0}
.line{padding-inline:.7em;scroll-margin-block:1.5em 9em}
.line button{color:inherit;background:transparent;padding:.28em 0;cursor:pointer;border:none;font:inherit}
.line .code{white-space:nowrap}
.line button:before{content:'▶';font-size:.77em;color:var(--gold);padding-right:.6em}
.line button:hover time{text-decoration:underline;text-underline-offset:.25em}
.line[aria-current=true]{background:#e5ba7b13;box-shadow:-.22em 0 var(--gold)}
.listenFiles{display:flex;gap:.8em 2em;flex-wrap:wrap;margin:0 0 2em}
@media(max-width:670px){.listen{flex-direction:column;gap:.45em;padding:.6em 0}.listen label{margin-inline:auto;font-size:.84em}}
@media print{.line button:before{display:none}.line[aria-current=true]{padding-left:0;box-shadow:none;background:none}}
.line p{margin:0;color:var(--ivory);font:500 clamp(23px,2.25vw,35px)/1.18 var(--serif)}
.source,.cue{font-size:.88em;color:var(--muted);max-width:84ch}
.index{margin:0 0 2em;gap:.45em 1.3em}
.index a{text-decoration:none;padding:.35em 0}
.index a:hover{color:var(--gold)}
.phones{grid-template-columns:repeat(3,minmax(0,1fr))}
.phones img{height:min(57vw,74vh)}
.guide{max-width:78em;margin-inline:auto}
.guide article{max-width:81ch}
.guide h3{margin:0 0 .45em}
.guide ol{padding-left:1.25em}
.guide li{margin:.45em 0}
@media(max-width:820px){.scene,.line{display:block}.line>div{margin-bottom:.55em}.scene th{width:7em}.phones{grid-template-columns:repeat(2,minmax(0,1fr))}.phones img{height:94vw}dialog{padding:.5em}dialog img{height:calc(100dvh - 146px)}}
@media print{
 @page{size:A4;margin:16mm}
 :root{color-scheme:light;--ivory:#1e1510;--muted:#362e28;--gold:#794411;--stroke:#af9d8b}
 body{width:auto;color:#1e1510;background:white;font-size:10pt}header,footer,nav,dialog,.noprint{display:none!important}
 main,section{margin:0;padding:0;border:0}section{break-before:page}h1{font-size:33pt}h2{font-size:24pt}h3{font-size:16pt}
 .scene,.line{display:grid;grid-template-columns:11em 1fr;gap:1.7em}
 .line p{font-size:14pt}.line{padding:.65em 0}article{padding:1em 0}
 .guide{font-size:10.35pt;line-height:1.415}.guide p{margin-bottom:.59em;max-width:none}.guide h1{font-size:27pt;max-width:none}.guide ol{list-style:none;padding-left:0;margin:.73em 0}.guide ol time{display:inline-block;width:3.9em;font-weight:600}.guide article{padding:.65em 0}.guide h3{font-size:15pt}.guide li{margin:.25em 0}
}
</style></head><body>"""
head+='<template id="licenses">'+licenses+'</template>'
viewer=template[template.index('<dialog'):template.index('const light=')]+template[template.index('const dialog='):]
titles={'Галерея':'Галерея','Сценарий':'Сценарий','Дикторский текст':'Голос и текст','Ведущему':'Ведущему'}
def page(name,label,title,lead,body):
    links=''.join(f'<a href="{k}.html">{v}</a>' for k,v in titles.items() if k!=name)
    enter='<a href="Проявление.html" class="enter">Открыть показ</a>'
    cls='guide' if name=='Ведущему' else ''
    result=head.replace('Искусство наблюдения',name)
    result+=f'<header id="top"><small>Горгиппия &nbsp; / &nbsp; 1977–2027</small><nav>{links}{enter}</nav></header>'
    result+=f'<main class="{cls}"><small>{label}</small><h1>{title}</h1><p>{lead}</p>{body}</main>'
    result+=f'<footer><small>Проявление &nbsp; / &nbsp; Анапа</small><a href="#top">Наверх</a>{enter}</footer>'
    result+=viewer if name=='Галерея' else '</body></html>'
    save(name+'.html',result)

eras=['Пролог','I · 1977–1986','II · 1987–1996','III · 1997–2006','IV · 2007–2016','V · 2017–2026','Финал']
index='<nav class="index">'+''.join(f'<a href="#c{i}"><time>{time(a)}</time> &nbsp;{n}</a>' for i,(a,n) in enumerate(chapters))+'</nav>'
def chapter(i):
    start,n=chapters[i]
    end=chapters[i+1][0] if i<len(chapters)-1 else dur
    return f'<section id="c{i}"><small>{time(start)}–{time(end)} &nbsp; / &nbsp; {eras[i]}</small><h2>{n}</h2>'
def cue(t1,t2,line):
    return f'<blockquote><time>{time(t1)}–{time(t2)}</time>{escape(line)}</blockquote>'
effects=dict(lamp='щелчок лампы',page='шелест бумаги',lid='крышка',file='папка или вкладыш',liquid='вода в кювете',loupe='оправа лупы',pivot='шарнир лампы',step='короткий стук',ruler='линейка',draw='грифель',beep='сигнал',shutter='затвор')
def bed(t):
    if t<2:return 'Море проступает из тишины'
    if t<31:return 'Море за окном'
    if t<39:return 'Море почти стихает'
    if 153<=t<163:return 'Едва слышно море. Оставить страницу для чтения'
    if 321<=t<335:return 'Море ближе'+('. С 05:35 почти стихает' if t==330 else '')
    if 335<=t<343:return 'Море почти стихает'
    return 'Дальний прибой'
change={'names':'Через каждые четыре секунды поворачивается следующий отпечаток. Начала поворотов в 04:51, 04:55, 04:59, 05:03 и 05:07. Затем на разворот ложится маршрут.',
        'print5':'Без затемнения. Переводим внимание с пустой ячейки на первый отпечаток.',
        'return':'Рамка видоискателя проступает поверх двора. В репетиции с 05:30 появляется постановочная группа.',
        'timer':'После 3–2–1 срабатывает затвор. Короткая засветка.',
        'expose':'Проявившийся отпечаток уменьшается, освобождая место посвящению.',
        'dedication':'Через затемнение возвращаемся к корешкам коробок.',
        'invitation':'В 06:00 открывается свободный выбор любого дела.'}
book=index+'<p class="cue">Время отсчитывается с запуска. У каждой реплики указаны вход и выход. Если фраза продолжается за границей плана, она повторена с тем же временем. При смене сцены свет уходит за 0,39 секунды и возвращается за столько же. В режиме сокращённого движения затемнение отключено.</p>'
for i,(a,scene,code,cam,angle,action,light,intent,guest) in enumerate(shots):
    if a in [t for t,_ in chapters]:
        if i:book+='</section>'
        book+=chapter([t for t,_ in chapters].index(a))
    b,after,_,_,angle2,*_=shots[i+1] if i+1<len(shots) else [dur,None,None,None,'']
    cut=change.get(code,('Затемнение. ' if scene!=after else 'Плавный переход. ')+angle2+'.')
    audio=bed(a)+'. '+' · '.join(time(t)+' '+effects[k] for t,k in sounds if a<=t<b)
    if code=='timer':guest='Перевернуть фотографию двора. В репетиции можно запустить автоспуск'
    if code=='dedication':guest='Рассмотреть карточку и перейти к маршруту'
    if code=='print4':guest='Открыть оборот с именами исследователей'
    if code=='stamp':guest='Осмотреть стол и выбрать предмет'
    if code=='parts':action+=' Карандаш продолжает складку одежды на кальке'
    text=''.join(cue(t,u,ln) for t,u,ln in voice if a<u and b>t) or '<p>Без слов.</p>'
    rows=''.join(f'<tr><th>{k}</th><td>{v}</td></tr>' for k,v in [('Свет',light),('Звук',audio),('Задача',intent),('Переход',cut),('Зритель',guest)])
    book+=f'<article class="scene" id="s{i+1}"><div><small>План {i+1:02} &nbsp; / &nbsp; {b-a} с</small><time>{time(a)}–{time(b)}</time><h3>{angle}</h3></div><div><strong>{action}.</strong><table>{rows}</table>{text}</div></article>'
book+='</section>'
page('Сценарий','Режиссёрский сценарий &nbsp; / &nbsp; 06:00',score['title'],'Пять раз мы помещаем в альбом изображение. И только в конце начинаем читать обороты. Подпись, которую в музее легко пропустить, становится главным событием кадра.',book)
cues=index+"""
<p class="cue noprint">Нажмите на время рядом с репликой, чтобы услышать её в шестиминутной записи. Можно продолжить слушать или остановить воспроизведение внизу страницы.</p>
<div class="noprint listenFiles"><a href="Григорий.mp3" download>Голос без длинных пауз · MP3</a><a href="Голос-06-00.mp3" download>Голос для монтажа · 06:00</a><a href="Реплики.srt" download>Субтитры · SRT</a></div>
"""
for i,(a,n) in enumerate(chapters):
    end=chapters[i+1][0] if i<len(chapters)-1 else dur
    cues+=chapter(i)
    for j,(t,u,ln) in enumerate(voice,1):
        if not a<=t<end:continue
        words=escape(ln).replace('II-75','<span class="code">II-75</span>')
        cues+=f'<article class="line" data-start="{t}" data-end="{u}"><div><small>Реплика {j:03}</small><button aria-label="Слушать с реплики {j:03}"><time>{time(t)}–{time(u)}</time></button></div><p>{words}</p></article>'
        if j==22:cues+='<p class="cue">До 02:43,2 оставляем страницу читателю. Дальше голос звучит чуть тише.</p>'
        if j==49:cues+='<p class="cue">В показе слышны три сигнала и затвор. Две следующие строки появляются на отпечатке.</p>'
    cues+='</section>'
cues+="""
<div class="listen noprint"><audio controls preload="metadata" aria-label="Рассказ с паузами показа" src="Голос-06-00.mp3"></audio><label><input id="follow" type="checkbox">Следить за текстом</label><span class="listenError" role="status" hidden>Не удалось открыть запись. Проверьте, что «Голос-06-00.mp3» лежит рядом с этой страницей.</span></div>
<script>
const track=document.querySelector('audio'),rows=[...document.querySelectorAll('.line')]
const follow=document.querySelector('#follow'),alertBox=document.querySelector('.listenError')
let active
function followVoice(){
  if(!active||!follow.checked)return
  const rect=active.getBoundingClientRect()
  if(rect.top<0||rect.bottom>document.querySelector('.listen').getBoundingClientRect().top-10){
    active.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
}
follow.onchange=followVoice
track.onplaying=()=>{alertBox.hidden=true}
track.onerror=()=>{alertBox.hidden=false}
function highlight(){
  const t=track.currentTime
  const next=rows.find(row=>Number(row.dataset.start)<=t&&t<Number(row.dataset.end))
  if(active===next)return
  active?.removeAttribute('aria-current')
  active=next
  active?.setAttribute('aria-current','true')
  followVoice()
}
rows.forEach(row=>row.querySelector('button').onclick=()=>{
  track.currentTime=Number(row.dataset.start)
  highlight()
  track.play().catch(err=>{if(err.name==='NotSupportedError')alertBox.hidden=false})
})
track.ontimeupdate=track.onseeked=highlight
</script>"""
page('Дикторский текст',f'Голос и текст &nbsp; / &nbsp; {len(voice)} реплики &nbsp; / &nbsp; 06:00','Шесть минут, чтобы увидеть музей','Рассказчик — Григорий. Голос создан в ElevenLabs v4. Здесь можно услышать его отдельно. В самом показе за окном шумит море, шелестит бумага и срабатывает затвор.',cues)
save('Реплики.srt',''.join(f'{j}\n{srt(t)} --> {srt(u)}\n{ln}\n\n' for j,(t,u,ln) in enumerate(voice,1)))


guide="""
<p class="noprint"><a href="Памятка.pdf">Печатный экземпляр · А4</a></p>
<article>
<h3>Перед встречей</h3>
<p>Откройте <a href="Проявление.html">Проявление.html</a> из распакованной папки в Chrome или Edge с WebGL 2. Интернет не нужен. Проверьте, как слышен голос на фоне моря. Оставьте флажок репетиции пустым. Для встречи выберите <strong>«С ведущим»</strong> и нажмите F. Для просмотра без остановок подойдёт <strong>«Начать показ»</strong>.</p>
<p>«Соберём к юбилею альбом Горгиппии. С какой фотографии вы бы начали?» Дайте зрителю рассмотреть стол. Через две секунды начнёт говорить Григорий. Кнопка CC скроет субтитры. При выключенном звуке они вернутся. <a class="noprint" href="Дикторский текст.html">Послушать реплики</a></p>
</article>
<article>
<h3>Одна остановка на выбор</h3>
<p>Двиньте мышь или коснитесь экрана. Нажмите <strong>«Передать зрителю»</strong> или H. Дайте человеку закончить действие. Кнопка <strong>«Продолжить показ»</strong> вернёт к этой же секунде. Пробные записи исчезнут, личный альбом сохранится.</p>
<ol>
<li><time>00:50</time> &nbsp; «Что делает конверт гостиницы рядом с улицей?» Предложите поднять клапан.</li>
<li><time>01:29</time> &nbsp; «Найдёте эту же подвеску на втором снимке?» Передайте лупу.</li>
<li><time>03:04</time> &nbsp; «Перевернём лист?» В 03:21 можно приложить линейку к контуру Б.</li>
<li><time>04:10</time> &nbsp; «Куда идёт складка?» Предложите положить кальку на учебный рисунок.</li>
</ol>
<p><strong>02:33–02:43</strong> оставьте в тишине. Дата на закладке относится к перевозке камня в 1975 году. Очерк издан в 2000 году. Двор снят 2 мая 2021 года.</p>
</article>
<article>
<h3>На обороте снимка</h3>
<p>В 04:50 дайте прочитать имена. Не подсказывайте, кто остался за камерой. Дождитесь посвящения. Положите рядом <a href="Маршрут.html">маршрут по музею</a>. В игре каждый выберет свои остановки. Перед прогулкой уточните, что доступно в залах.</p>
<p>«Что вы первым делом показали бы у настоящей витрины? Кого важно включить в общий снимок?» Обсудите с музеем подписи, маршрут и участие сотрудников в выборе изображений и воспоминаний.</p>
</article>
<article>
<h3>Под рукой</h3>
<p>Пробел — пауза. ← → — соседняя глава. 0–6 — выбор главы. R — повтор плана. M — звук. F — полный экран. Esc — из пробного сеанса к показу, из показа в кабинет. В конце можно открыть любое дело или нажать «Показ 6:00».</p>
<p class="cue">Внутренний просмотр. Портрета коллектива пока нет. Репетиция с вымышленными людьми доступна отдельно. Шов по рисунку установить нельзя. Перед публичным показом нужны согласования по фотографиям дел II и V.</p>
</article>"""
page('Ведущему','Проявление &nbsp; / &nbsp; Анапа &nbsp; / &nbsp; 1977–2027','Шесть минут вместе с музеем','Памятка ведущему. Шесть минут на историю, ещё минута на передачу управления.',guide)
route=Path('.qa/director/album/Маршрут.html')
if route.exists():shutil.copyfile(route,out/route.name)
if '--papers' in sys.argv:sys.exit(0)

# Times are taken from the same real-time run that captured the frames.
targets=read(Path('scripts/director-show.mjs')).split('const targets=[',1)[1].split('try{',1)[0]
times={s:float(t) for t,s in re.findall(r"\[([.\d]+),'([^']+)'\]",targets)}
screens=[]
def figure(name,text,wide=False):
    screens.append(name)
    src='views/'+name+'.jpg'
    assert (out/src).is_file(),src
    cls=' class="full"' if wide else ''
    stamp=time(times[name]) if name in times else '06:00' if name=='cabinet' else '·'
    return f'<figure{cls}><a href="{src}"><img src="{src}" alt="{escape(text)}"></a><figcaption><time>{stamp}</time>{escape(text)}</figcaption></figure>'
def grid(*pairs):
    return '<div class="grid">'+''.join(figure(*a) for a in pairs)+'</div>'
groups=[
[('morning','Анапа. На стол ещё не падает свет лампы.'),('lamp','Загорается лампа. На конверте проступает штемпель к пятидесятилетию.'),('spines','Пять десятилетий на корешках коробок.',True)],
[('box1','Из первой коробки поднимается папка.'),('bath','В красном свете кюветы проступает мощение.'),('street','От отдельных камней отходим к улице между домами.'),('hotel','Конверт «Магнолии». Игровая реконструкция по воспоминаниям.'),('flap','Деталь из рассказа Зои Лемякиной меняет смысл фотографии.'),('zone','Работа Ирины Кругликовой помогла определить границы заповедной зоны.'),('one','Первое место занято. На развороте фотография Александра Байдукова.',True)],
[('pair','Два отпечатка на столе.'),('pendant','Лупа переходит с одного шейного обруча на другой.'),('mats','Под паспарту расходятся подписи. Гипс в Анапе, мрамор в Москве.',True),('reading','Как прочесть имя отца Неокла?'),('hall','Страница досье о создании экспозиции 1996 года.'),('two','Оба портрета в одном развороте.',True)],
[('yard','Двор заповедника 2 мая 2021 года. Снимок Alexxx1979.'),('book','В 2000 году музей издал «Горгиппийский сборник».'),('ribbon','Закладка открывает дату перевозки последнего камня пола склепа Геракла.'),('silence','Страница остаётся перед читателем. Пересказ очерка Зои Лемякиной.'),('three','В альбоме остаётся снимок двора со своей датой.',True)],
[('leaf','Боковой свет на модели штампованной фольги.'),('turn','Трилистник поворачивается к свету.'),('relief','Под лупой видны бороздки на обороте.',True),('ruler','Линейка совмещена с контуром Б. Масштаб 1 к 20.'),('plan','Калька ложится на план. Саркофаг № 1 в склепе II-75.'),('bands','Первая примерка. Две ленты по тринадцать листьев.'),('fabric','Вторая примерка. Те же двадцать шесть листьев на ткани.'),('catalog','Условные обложки каталога и источника обмеров.'),('four','На отпечатке одна из двух возможных раскладок.')],
[('goddess','Протома богини. Учебная иллюстрация по описанию.'),('hands','Как пальцы придерживают накидку?'),('pencil','На кальке карандаш продолжает складку. Линии изломов неизвестны.',True),('labour','В мастерской. Соединение, восполнение утрат и подбор тона.'),('article','О работе реставраторов рассказала Полина Шляхова.'),('album','Пять отпечатков собраны. Остаётся одно пустое окно.',True)],
[('names1','Кто сохранил улицу.'),('names2','Кто создавал экспозицию.'),('names3','Кто записал и издал воспоминания.'),('names4','Кто готовил каталог и работал с обмерами.'),('names5','Кто вернул целостность предмету и рассказал о работе.'),('walk','Две остановки из пяти. В личном альбоме выбор за посетителем.'),('court','Тот же двор, что в третьем деле. Здесь предстоит собрать людей.',True),('timer','Кто держит фотоаппарат?'),('print','После затвора проступает документальный снимок двора.'),('dedication','Место для юбилейного портрета остаётся открытым.',True),('invitation','Возвращение в кабинет.'),('cabinet','Играть можно с любой коробки.')]]
gallery=index+figure('menu','При первом запуске выбран документальный финал.')
for i,g in enumerate(groups):gallery+=chapter(i)+grid(*g)+'</section>'
gallery+='<section><small>За столом</small><h2>Передача управления</h2>'+figure('guest','Гость взял лупу и перевернул золотой лист. Кнопка в углу возвращает в показ.')+'<div class="phones">'+figure('phone','Запуск на телефоне.')+figure('phone-mail','Пауза у конверта.')+figure('phone-album','Имена на обороте.')+'</div></section>'
gallery+='<details><summary>Посмотреть постановочную репетицию</summary><p>Два изображения с вымышленными персонажами подготовлены для предыдущего этапа с помощью ImageGen. Это отдельный вариант для обсуждения композиции юбилейного снимка.</p>'+grid(('rehearsal','Постановка. Группа в видоискателе.'),('portrait','Постановка. Фотограф успел войти в кадр.'))+'</details>'
gallery+="""
<section><small>Материалы &nbsp; / &nbsp; Внутренний просмотр</small>
<p class="source">Улица — <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_ancient_city_of_Gorgippia_%28archaeological_site%29.jpg">Александр Байдуков, 28 августа 2017 года</a>. Двор — <a href="https://commons.wikimedia.org/wiki/File:Anapa._The_archaeological_site_of_Gorgippia_P5020637_2350.jpg">Alexxx1979, 2 мая 2021 года</a>. Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Изменены масштаб и формат, у улицы также тон и кадрирование. Производные фотографий доступны на тех же условиях.</p>
<p class="source">Два снимка Неокла даны в <a href="https://museumanapa.ru/статуя-правителя/">статье Андрея Новичихина</a>. Авторы фотографий не указаны. В делах I и III использованы материалы <a href="https://museumanapa.ru/wp-content/uploads/2021/07/Горгиппийский-сборник.-2000-г.-2.pdf#page=9">очерка Зои Лемякиной</a>. Конверт, карточки, обложки и вёрстка сборника созданы для игры. В IV деле использованы опубликованные обмеры Екатерины Алексеевой. Назначение листьев остаётся предметом обсуждения.</p>
<p class="source">В V деле рисунок создан с помощью ImageGen по описанию. О реставрации рассказала <a href="https://museumanapa.ru/спасение-великой-матери-богов-истори/">Полина Шляхова</a>. Снимок одной из находок в игровой папке — пресс-служба Анапского археологического музея, <a href="https://bloknotanapa.ru/news/v-arkheologicheskiy-muzey-anapy-peredany-unikalnye-1572724">«Блокнот Анапа»</a>. Для публичного использования музейных фотографий из II и V дел нужны согласования. Ссылки на первоисточники открываются при наличии интернета.</p></section>"""
assert set(times)<set(screens) and len(set(screens))==len(screens)
page('Галерея',f'Кадры показа &nbsp; / &nbsp; {len(screens)} снимков','Шесть минут, чтобы увидеть музей','Кадры сняты во время непрерывного показа в Chrome. В конце собраны примеры передачи управления, сенсорного режима и постановочной репетиции. Откройте снимок, чтобы рассмотреть его крупнее. Листайте стрелками.',gallery)
if '--preview' in sys.argv:sys.exit(0)


tests=['first','second','third','fourth','fifth','checks','desktop','touch','legacy','realtime','timing','boundaries','voice','playback','delivery']
proof={k:load(reports/(k+'.json')) for k in tests}
fingerprint=digest(app)
for name,data in proof.items():
    assert data['sha256']==fingerprint and data['checks'] and not data['errors'],name
for name,sha in proof['delivery']['files'].items():assert digest(out/name)==sha,name
for name,data in proof['voice']['files'].items():assert digest(out/name)==data['sha256'],name
assert len(proof['voice']['cues'])==len(voice)
assert len(proof['timing']['checks'])>=13 and len(proof['realtime']['checks'])>=12
assert set(screens)==set(proof['realtime']['screens']+proof['desktop']['screens']+[s for s in proof['touch']['screens'] if s.startswith('phone')])
summary={k:len(v['checks']) for k,v in proof.items()}
print('Checks:',summary)
print('Hash:',fingerprint)
def pack(target,files,base=Path('.'),extract=None):
    files=list(files)
    paths={p.relative_to(base).as_posix():p for p in files}
    assert len(paths)==len(files)
    assert all(p.is_file() and not p.is_symlink() and '.private' not in p.parts and '..' not in p.parts for p in paths.values())
    with ZipFile(target,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
        for entry,path in sorted(paths.items()):
            z.write(path,entry)
    with ZipFile(target) as z:
        assert set(z.namelist())==set(paths) and z.testzip() is None
        for entry,path in paths.items():
            assert z.read(entry)==path.read_bytes()
        if extract:z.extractall(extract)
    print(target,len(paths),'files',target.stat().st_size,'bytes')

pack(Path('output/Проявление-Шесть-минут.zip'),[app,*[out/k for k in proof['delivery']['files']],*[out/'views'/f'{s}.jpg' for s in screens]],out,Path('.qa/director/unpacked'))
src=[p for p in Path('src').rglob('*') if p.is_file() and p.suffix in ('.css','.ts','.json','.mp3','.glb','.webp','.jpg','.png','.md')]
src+=[p for p in Path('scripts').glob('*') if p.is_file() and p.suffix in ('.mjs','.py','.html')]
src+=[Path(name) for name in ['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']]
src+=[p for p in doc.glob('*.md') if not p.name.startswith('next-chat-')]
src+=[reports/(k+'.json') for k in tests]
# Carry handoff notes and the release tool's data with future source packages.
src+=[Path(name) for name in ['AGENTS.md','START-HERE.md','NEW-CHAT.txt','NEW-CHAT-SHORT.txt','HISTORY.md','.gitattributes']]
src+=[doc/'release'/name for name in ['README.md','manifest.json','history.json']]
src+=sorted((doc/'qa-3d/video').glob('*.json'))
src+=[Path('web')/name for name in ['banner.jpg','anniversary.svg','launch.svg','pages.css']]
src+=[Path('.github/workflows/pages.yml')]
pack(Path('output/Режиссёрская-исходники.zip'),src)

