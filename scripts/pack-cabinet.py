"""Package only the public cabinet, and keep source + test evidence separate."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

out = Path('output/cabinet')
app = out / 'Проявление.html'
evidence = Path('docs/proyavlenie/qa-3d/cabinet')
evidence.mkdir(parents=True, exist_ok=True)
reports = {}
for key in ('archive', 'walk', 'auto'):
    name = key + '.json'
    raw = (Path('.qa/check-cabinet') / name).read_bytes()
    reports[key] = report = json.loads(raw)
    assert report['ok'] and not report['errors'] and report['bytes'] == app.stat().st_size, name
    (evidence / name).write_bytes(raw)
assert abs(reports['auto']['auto']['seconds'] - 90) < 1
assert len(reports['archive']['boxes']) == 5
assert reports['archive']['route'] == (out/'Маршрут.html').stat().st_size
assert (out/'Галерея.html').read_text(encoding='utf-8').count('<figure') == len(reports['archive']['screens'])

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def pack(name, files):
    files = sorted(files)
    def member(path):
        return (path.relative_to(out) if name == delivery else path).as_posix()
    with ZipFile(name, 'w', compression=ZIP_DEFLATED, compresslevel=6) as z:
        for path in files:
            assert path.is_file() and '.private' not in path.parts
            z.write(path, member(path))
    with ZipFile(name) as z:
        assert len(z.namelist()) == len(files) and z.testzip() is None
        for path in files:
            assert z.read(member(path)) == path.read_bytes()
    print(name, len(files), name.stat().st_size, digest(name))

delivery = Path('output/Проявление-Кабинет.zip')
source = Path('output/Кабинет-исходники.zip')
pack(delivery, [app, out/'Маршрут.html', out/'Галерея.html'] +
     [out/'views'/f'{s}.jpg' for s in reports['archive']['screens']])
pack(source, [p for p in Path('src').rglob('*') if p.is_file()] +
      [Path(n) for n in ('package.json','package-lock.json','index.html','vite.config.mjs','tsconfig.json','README.md',
       'scripts/standalone.mjs','scripts/verify.mjs','scripts/cabinet-gallery.mjs','scripts/verify-cabinet.mjs',
       'scripts/pack-cabinet.py','docs/proyavlenie/cabinet.md','docs/proyavlenie/scenario.md')] +
      list(evidence.glob('*.json')))
(evidence/'SHA256.txt').write_text(''.join(f'{digest(p)}  {p.as_posix()}\n' for p in
    (app, out/'Маршрут.html', out/'Галерея.html', delivery, source)), encoding='utf-8')
old = Path('output/archive/before-cabinet')
assert digest(old/'Проявление.html') == digest(Path('output/demo-3d/Проявление.html'))
(old/'SHA256.txt').write_text(''.join(f'{digest(p)}  {p.name}\n' for p in
    (old/'Проявление.html', old/'source.zip')), encoding='utf-8')
