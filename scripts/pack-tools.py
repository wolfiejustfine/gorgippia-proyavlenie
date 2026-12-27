"""Build the offline exhibition set, then verify every byte in both archives."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import base64, hashlib, json, re, statistics, sys
from html import escape

root=Path('output/tools')
docs=Path('docs/proyavlenie')
proof=docs/'qa-3d/tools'
proof.mkdir(exist_ok=True,parents=True)
app=root/'Проявление.html'
archive=Path('output/archive/before-tools')
qa=Path('.qa/check-tools')
def sha(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def save(name,data):
    (proof/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf8')
def pack(dest,paths,base=Path('.')):
    paths=sorted(paths)
    with ZipFile(dest,'w',compression=ZIP_DEFLATED,compresslevel=5) as z:
        for p in paths:
            assert p.is_file() and '.private' not in p.parts
            entry=ZipInfo(p.relative_to(base).as_posix(),date_time=(2026,12,26,0,0,0))
            z.writestr(entry,p.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=5)
    with ZipFile(dest) as z:
        assert len(z.namelist())==len(paths) and z.testzip() is None
        for p in paths:
            assert z.read(p.relative_to(base).as_posix())==p.read_bytes()
    print(dest,len(paths),dest.stat().st_size)

groups={
'COVER':[('cabinet','Предрассветный кабинет · общий план')],
'LIGHT':[('lamp-direct','Лампа в кабинете · прямой свет')],
'OPTICS':[
 ('first','На столе · четыре инструмента',1),
 ('glass-front','Жилки под стеклом · лицевая сторона'),
 ('glass-back','Та же деталь с оборота · боковой свет'),
 ('glass-cold','Лампа выключена · в свете окна'),
 ('phone-gold','Осмотр на телефоне · эмуляция касаний')],
'DESK':[
 ('unmarked','Пять открытых коробок · первые наблюдения ещё впереди',1),
 ('folder','Снятая крышка и архивная папка'),
 ('shelf','Пять коробок одного дела'),
 ('sketch','Зарисовка на свободном листе'),('rub','Ластик на обратном конце карандаша'),
 ('fieldwork','Лупа над графитом · линия у кромки линейки',1)],
'CASE':[
 ('intro','Заставка'),('letter','Письмо'),
 ('glass-inventory','Опись после расчистки'),('glass-book','Мерная книжка'),
 ('measure-a','Линейка у контура А'),('measure-b','Линейка у контура Б'),
 ('pencil-on','Штрих по кромке на повёрнутой копии'),('eraser','Ластик снимает часть графита'),
 ('combined','Ноль на риске · шкала под стеклом',1),
 ('trace-away','Калька снята с плана'),('trace-return','Повторное совмещение'),
 ('glass-trace','Графит и оба слоя в поле зрения'),('laptop','Рабочий стол · 1366 × 768'),
 ('bands','Примерка на ленты'),('cloth','Примерка на ткань'),
 ('desk','Материалы пяти коробок и лист для записей',1),
 ('own-notes','Набросок на отдельном листе'),
 ('compact','Профиль для четырёх логических процессоров · эмуляция'),
 ('notebook','Наблюдения и личная версия'),('draft','Исправление черновика'),
 ('result','Этикетка для витрины'),('phone-wide','Телефон · альбомная ориентация')],
'PHONES':[('phone-small','320 × 568 · помощь'),('phone-map','Калька'),('phone-survey','Обмер'),('phone-pair','Два документа')]
}
page=Path('scripts/tools-gallery.html').read_text('utf8')
frames=['lamp-side','lamp-off']
n=0
for group,entries in groups.items():  # Keep the original display order.
    markup=[]
    for key,label,*large in entries:
        frames.append(key)
        n+=1
        src='views/'+key+'.jpg'
        assert (root/src).is_file(),src
        cls='full' if large else ''
        markup.append(f'<figure class="{cls}"><a href="{src}"><img src="{src}" alt="{escape(label)}"></a><figcaption><span>{n:02}</span>{escape(label)}</figcaption></figure>')
    page=page.replace('@'+group+'@','\n'.join(markup))
html=app.read_bytes()
assert len(frames)==len(set(frames))
styles=html.split(b'<style>',1)[1].split(b'</style>',1)[0].decode('utf8')
fonts='\n'.join(re.findall(r'@font-face\s*\{[^}]+\}',styles))
assert 'base64' in fonts
page=page.replace('@FONTS@',fonts)
licenses=html.decode('utf8').split('<template id="licenses">')[1].split('</template>')[0]
page=page.replace('</body>','<template id="licenses">'+licenses+'</template></body>')
gallery=root/'Галерея.html'
guide=root/'Ведущему.html'
guide.write_bytes(Path('scripts/tools-guide.html').read_bytes())
gallery.write_bytes(page.encode('utf8'))
if '--gallery' in sys.argv:
    sys.exit(0)

reports={}
for kind in ['mouse','touch','legacy','study','archive','walk','auto','speed','warm']:
    raw=(qa/(kind+'.json')).read_bytes()
    r=reports[kind]=json.loads(raw)
    assert r.get('ok') and not r['errors'],kind
    if kind in ('speed','warm'):
        assert len(r['runs'])==(8 if kind=='speed' else 4)
        if kind=='warm':assert all(len(row['turns'])==3 and row['paperTravel']>52 for row in r['runs'])
        for run in r['runs']:
            assert run['bytes']==Path('output',run['version'],'Проявление.html').stat().st_size
    else:
        assert r['bytes']==len(html),kind
        if 'sha256' in r: assert r['sha256']==sha(app)
    (proof/(kind+'.json')).write_bytes(raw)
assert abs(reports['auto']['auto']['seconds']-90)<1 and len(reports['auto']['auto']['audio'])==6
assert len(reports['archive']['boxes'])==5 and reports['archive']['route']>0
assert reports['mouse']['previousArchive'] and reports['touch']['touch']
assert all(len(reports[k]['records'])==5 for k in ('mouse','touch'))
assert set(frames)=={x for k in ('mouse','touch','legacy','study') for x in reports[k]['screens']}
summary=[]
for w in (1366,1920):
    for v in ('desk','tools'):
        runs=[r for r in reports['speed']['runs'] if r['width']==w and r['version']==v]
        result=dict(width=w,version=v,ready_ms=round(statistics.median(r['start'] for r in runs),1))
        for key in ['room','rest','paper','lens','deskIdle']:
            if key not in runs[0]:continue
            rate='raf' if key in ['paper','lens'] else 'worldFPS'
            result[key]=round(statistics.median(r[key][rate] for r in runs),1)
        summary.append(result)
save('summary.json',summary)
repeat=[]
for v in ('desk','tools'):
    runs=[r for r in reports['warm']['runs'] if r['version']==v]
    rates=[a['worldFPS'] for r in runs for a in [*r['turns'],r['room']]]
    repeat.append(dict(version=v,width=1366,median=round(statistics.median(rates),1),samples=rates))
save('warm-summary.json',repeat)
assets={}
with ZipFile(archive/'source.zip') as z:
    for p in Path('src/assets').rglob('*'):
        if not p.is_file():continue
        data=p.read_bytes()
        assert z.read(p.as_posix())==data and base64.b64encode(data) in html,p
        assets[p.as_posix()]=sha(p)
assert len(assets)==26
for line in (archive/'SHA256.txt').read_text('utf8').splitlines():
    digest,item=line.split('  ',1)
    assert sha(archive/item)==digest,item
    if item=='SHA256-desk.txt':assert sha(docs/'qa-3d/desk/SHA256.txt')==digest
    if item.startswith('desk/') or item in ['Проявление-Стол.zip','Стол-исходники.zip']:
        assert sha(Path('output')/item)==digest,item
save('assets.json',assets)
delivery=Path('output/Проявление-Инструменты.zip')
source=Path('output/Инструменты-исходники.zip')
shots=[root/'views'/(name+'.jpg') for name in frames]
pack(delivery,[app,guide,gallery,*shots],root)
if '--delivery' in sys.argv:
    sys.exit(0)
unpacked=json.loads((proof/'unpacked.json').read_text('utf8'))
assert unpacked['ok'] and unpacked['delivery']==sha(delivery) and unpacked['html']==sha(app)
assert sorted(unpacked['frames'])==sorted(p.name for p in shots)
sources=[p for name in ['scripts','src'] for p in Path(name).rglob('*') if p.is_file() and '__pycache__' not in p.parts]
sources.extend(map(Path,['.gitignore','index.html','README.md','package.json','package-lock.json','tsconfig.json','vite.config.mjs']))
pack(source,[*sources,*Path('docs').rglob('*.md'),*proof.glob('*.json')])
(proof/'SHA256.txt').write_text(''.join(f'{sha(p)}  {p.as_posix()}\n' for p in (app,gallery,guide,delivery,source,*shots)),'utf8')
print('Assets, original release, CRC and ZIP contents verified')
