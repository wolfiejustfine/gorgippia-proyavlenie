"""Reproducible offline distribution, separate source, replay and QA evidence."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json

root = Path('output/desk')
docs = Path('docs/proyavlenie')
proof = docs/'qa-3d/desk'
proof.mkdir(exist_ok=True, parents=True)
app = root/'Проявление.html'
reports = {}
for name in ['desk', 'walk', 'auto']:
    raw = (Path('.qa/check-desk')/(name+'.json')).read_bytes()
    reports[name] = r = json.loads(raw)
    assert r.get('ok') and r.get('bytes') == app.stat().st_size and not r['errors'], name
    (proof/(name+'.json')).write_bytes(raw)
qa = reports['desk']
assert qa['layout'] and qa['narrow'] and qa['pinch'] and qa['touch'] and qa['persistence'] and qa['previousArchive']
assert len(qa['records']) == 10 and len(qa['screens']) == 26
assert abs(reports['auto']['auto']['seconds']-90) < 1

def pack(path, entries, base=Path('.')):
    entries = sorted(entries)
    with ZipFile(path,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
        for p in entries:
            assert p.is_file() and '.private' not in p.parts
            z.write(p,p.relative_to(base).as_posix())
    with ZipFile(path) as z:
        assert len(z.namelist()) == len(entries) and z.testzip() is None
        for p in entries:
            assert z.read(p.relative_to(base).as_posix()) == p.read_bytes()
    print(len(entries),path.stat().st_size)

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

titles = [
    'Проявление', 'Письмо к открытию выставки', 'Модель без этикетки', 'Пять архивных коробок',
    'Под крышкой', 'Осмотр под лупой', 'Оборотная сторона', 'Кисть и бумага', 'Первая примерка', 'Образец на описи',
    'Мерная книжка', 'Два слоя чертежа', 'Чертёж и обмер', 'Все материалы на столе', 'Калька над планом', 'Сравнение с книжкой', 'Две ленты', 'Полотно',
    'Полевой блокнот', 'Проверка черновика', 'Этикетка для витрины', 'Телефон · Письмо',
    'Телефон · Калька', 'Телефон · Два документа', 'Телефон · Этикетка', 'Горизонтальный экран'
]
shots = [root/'views'/(name+'.jpg') for name in qa['screens']]
cover = root/'views/desk.jpg'
if cover.exists():
    shots.append(cover)
    titles.append('Стол археолога · Пять открытых коробок')
front = ([26] if cover.exists() else []) + [0,1,2,3,4,5,6,7,21]
extras = [14,8,9,10,11,12,13,15,16,17,18,19,20,22,23,24,25]
assert sorted(front+extras) == list(range(len(shots))) and len(titles) == len(shots)
def picture(i):
    number = (front + extras).index(i)+1
    url = shots[i].relative_to(root).as_posix()
    return f'<figure><a href="{url}"><img src="{url}" alt="{titles[i]}"></a><figcaption>{number:02d} &nbsp;·&nbsp; {titles[i]}</figcaption></figure>'
gallery = root/'Галерея.html'
gallery.write_text("""<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Рабочий стол · Проявление</title><style>
*{box-sizing:border-box}body{max-width:1580px;background:#15100c;color:#f5e6ca;font:16px/1.53 Arial,sans-serif;margin:0 auto;padding:5vw}
p{max-width:65ch;color:#ddc8a9}a{color:#f7d8a2;text-underline-offset:4px}small{color:#deb477;letter-spacing:.14em;text-transform:uppercase}
h1{font:normal clamp(40px,6vw,88px)/1.07 Georgia,serif;letter-spacing:-.04em;margin:.27em 0}
nav a{display:inline-block;background:#f2deb9;color:#241609;padding:.75em 1.15em;border-radius:4px;text-decoration:none}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3vw;margin:3vw 0}
figure{margin:0}figure:first-child{grid-column:span 2}img{display:block;width:100%;max-height:87vh;object-fit:contain;filter:drop-shadow(0 10px 24px #0005)}
figcaption{padding:1em 0}summary{cursor:pointer;padding:1.25em 0;font-size:1.23em;color:#eccc96;border-top:1px solid #9a7e4c}
@media(max-width:740px){section{display:block}figure{padding:1em 0}}
</style></head><body><small>Проявление · 50 лет Горгиппии</small><h1>Стол археолога</h1>
<p>Материалы из пяти коробок остаются на одном столе. Положите два листа рядом, совместите чертежи и восстановите музейную этикетку. Снимки открываются в полном размере.</p>
<nav><a href="Проявление.html">Войти в кабинет</a></nav><section>"""+
    ''.join(picture(i) for i in front)+"""</section>
<details><summary>Посмотреть остальные кадры с разгадкой</summary><section>"""+
    ''.join(picture(i) for i in extras)+"""</section>
<p>Игровые реконструкции по монографии <a href="https://museumanapa.ru/wp-content/uploads/2024/02/alekseeva_2021.pdf#page=186">Е. М. Алексеевой</a>, 2021, с. 181–183. Документы и облик листа созданы для этой игры.</p>
</details></body></html>""",encoding='utf-8')

delivery = Path('output/Проявление-Стол.zip')
source = Path('output/Стол-исходники.zip')
pack(delivery,[app,gallery,*shots],root)
pack(source,[p for p in Path('src').rglob('*') if p.is_file()]+
    [Path(rel) for rel in ['index.html','README.md','tsconfig.json','package-lock.json','package.json','vite.config.mjs',
                           'scripts/verify.mjs','scripts/standalone.mjs','scripts/verify-desk.mjs','scripts/pack-desk.py']]+
    ([cover] if cover.exists() else []) +
    [docs/'desk.md',docs/'mystery.md',docs/'cabinet.md',docs/'scenario.md',*proof.glob('*.json')])
(proof/'SHA256.txt').write_text(''.join(f'{digest(p)}  {p.as_posix()}\n' for p in (app,gallery,delivery,source)),encoding='utf-8')
old = Path('output/archive/before-desk')
for f in [Path('output/mystery/Проявление.html'),Path('output/Проявление-Тайна-листа.zip'),Path('output/Тайна-листа-исходники.zip')]:
    if old.exists():
        assert digest(f)==digest(old/f.name)
