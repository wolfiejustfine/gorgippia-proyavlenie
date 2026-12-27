"""Check or restore the 2026-12-27 release without replacing any local edits.

Run "python -X utf8 scripts/release.py --help". Public downloads work without GitHub CLI.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import zlib
from contextlib import ExitStack
from fnmatch import fnmatchcase
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / 'docs/proyavlenie'
DATA = DOC / 'release'
GROUPS = ('films', 'kit', 'models', 'voice', 'history')
ASSETS = {
    'films': ('gorgippia-720p.mp4', 'gorgippia-1080p.mp4'),
    'kit': ('museum-kit.zip',),
    'models': ('original-models.zip',),
    'voice': ('voice-session.zip',),
}


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def checksum(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def target(name):
    """Only allow known output, voice and model folders within this checkout."""
    rel = Path(name)
    require(not rel.is_absolute() and '..' not in rel.parts and ':' not in name, name)
    path = ROOT / rel
    require(any(rel.is_relative_to(folder) for folder in
                ('output', 'voice-session', 'docs/proyavlenie/tripo/raw')), name)
    require(path.resolve() == path, f'Ссылка в пути {name}')
    return path


def verify(path, info):
    require(path.is_file(), f'Нет файла {path}')
    require(path.stat().st_size == info['bytes'] and checksum(path) == info['sha256'],
            f'Отличается от выпуска {path}')


def check_core(index):
    for name, info in index['output'].items():
        verify(target(name), info)
    html = index['output']['output/director/Проявление.html']['sha256']
    score = read(ROOT / 'src/director/score.json')
    require([score['duration'], *(len(score[k]) for k in ('chapters', 'shots', 'voice', 'sounds'))]
            == [360, 7, 47, 52, 63], 'Проверьте хронометраж и партитуру')
    reports = DOC / 'qa-3d'
    tests = 0
    proofs = sorted((reports / 'director').glob('*.json'))
    for path in proofs:
        proof = read(path)
        require(proof['sha256'] == html and not proof['errors'] and proof['checks'],
                f'Отчёт другой версии или ошибки в {path.name}')
        tests += len(proof['checks'])
    require(len(proofs) == 15 and tests == 504, 'Изменился набор протоколов показа')
    cues = read(reports / 'director/voice.json')['cues']
    require(len(cues) == 52, 'Неполная озвучка')
    for i, cue in enumerate(cues, 1):
        mp3 = ROOT / f'src/director/voices/{i:03}.mp3'
        require(cue['id'] == i and cue['sha256'] == checksum(mp3)
                and cue['start'] == score['voice'][i-1][0], f'Реплика {i}')
    for size in ('720p', '1080p'):
        report = read(reports / f'video/{size}.json')
        asset = index['assets'][f'gorgippia-{size}.mp4']
        require(report['input'] == html and report['sha256'] == asset['sha256']
                and report['bytes'] == asset['bytes'] and len(report['checks']) == 18
                and int(report['media']['nb_frames']) == 10800
                and float(report['media']['duration']) == 360, f'Отчёт видео {size}')
    print(f"Проверено {len(index['output'])} файлов из Git и 52 реплики. "
          f"С выпуском связаны {tests} проверок показа и 36 проверок двух фильмов.")


def fetch(options, index, tag, name, info):
    """Verify local downloads too, before reading or copying their contents."""
    cache = options.cache
    path = cache / name
    if not path.exists():
        require(not options.offline, f'Нужен файл {path}')
        cache.mkdir(parents=True, exist_ok=True)
        print(f'Получаю {name} из {tag}', flush=True)
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            url = f"https://github.com/{index['repo']}/releases/download/{tag}/{name}"
            try:
                with urlopen(url, timeout=90) as response, (Path(tmp) / name).open('xb') as dest:
                    shutil.copyfileobj(response, dest, length=1024**2)
            except HTTPError as error:
                # A private copy of the project can still use the authenticated CLI.
                if error.code not in (401, 403, 404) or not shutil.which('gh'):
                    raise
                subprocess.run(['gh', 'release', 'download', tag, '--repo', index['repo'],
                                '--pattern', name, '--dir', tmp], check=True)
            verify(Path(tmp) / name, info)
            # Do not let a concurrent download replace an existing file.
            with (Path(tmp) / name).open('rb') as src, path.open('xb') as dest:
                shutil.copyfileobj(src, dest, length=1024**2)
    verify(path, info)
    return path


def restore_or_check(options, entries, writer):
    """Check all pre-existing files in this group before creating missing ones."""
    missing = {}
    for name, info in entries.items():
        path = target(name)
        if path.exists() or options.action == 'verify':
            verify(path, info)
        else:
            missing[name] = info
    for name, info in missing.items():
        path = target(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
            new = Path(tmp) / 'data'
            with new.open('wb') as stream:
                writer(name, info, stream)
            verify(new, info)
            with new.open('rb') as src, path.open('xb') as dest:
                try:
                    shutil.copyfileobj(src, dest, length=1024**2)
                except BaseException:
                    dest.close()
                    path.unlink()
                    raise
            verify(path, info)
    print(f'Проверено {len(entries)}, восстановлено {len(missing)}.')


def handle_asset(options, index, name):
    print(name, flush=True)
    asset = index['assets'][name]
    entries = asset['members'] if 'members' in asset else {asset['path']: asset}
    with ExitStack() as stack:
        archive = None

        def write(key, info, out):
            nonlocal archive
            path = options.cache / name
            if 'members' not in asset:
                path = fetch(options, index, index['release'], name, asset)
                with path.open('rb') as src:
                    shutil.copyfileobj(src, out, length=1024**2)
                return
            if archive is None:
                path = fetch(options, index, index['release'], name, asset)
                archive = stack.enter_context(ZipFile(path))
            with archive.open(key) as src:
                shutil.copyfileobj(src, out, length=1024**2)

        restore_or_check(options, entries, write)


def handle_history(options, index):
    print('Предыдущие выпуски', flush=True)
    archive = read(DATA / 'history.json')
    entries = {k: v for k, v in archive['files'].items()
               if not options.pick or fnmatchcase(k, options.pick)}
    require(entries, 'Такого пути в архиве нет. Укажите маску вида "output/jubilee/*"')
    with ExitStack() as stack:
        volumes = {}

        def write(key, info, out):
            for part in info['pieces']:
                name = 'history-' + part.split('/')[0] + '.zip'
                if name not in volumes:
                    path = fetch(options, index, index['history'], name, archive['parts'][name])
                    volumes[name] = stack.enter_context(ZipFile(path))
                data = volumes[name].read(part)
                # Reuse the original raw deflate stream for files also found inside a ZIP.
                out.write(zlib.decompress(data, -15) if info.get('inflate') else data)

        restore_or_check(options, entries, write)


def main():
    parser = argparse.ArgumentParser(description='Проверка и восстановление выпуска «Проявления»')
    parser.add_argument('action', choices=['verify', 'restore'])
    parser.add_argument('groups', nargs='*', metavar='GROUP',
                        help='films, kit, models, voice, history или all. Без групп verify проверяет Git.')
    parser.add_argument('--cache', type=Path, default=ROOT / '.release-cache',
                        help='Папка вложений GitHub Releases')
    parser.add_argument('--offline', action='store_true', help='Использовать только локальные файлы')
    parser.add_argument('--pick', help='Маска для истории, например "output/jubilee/*"')
    options = parser.parse_args()
    if options.action == 'restore' and not options.groups:
        parser.error('Укажите группу материалов или all')
    if set(options.groups) - set(GROUPS) - {'all'}:
        parser.error('Допустимые группы ' + ', '.join(GROUPS + ('all',)))
    groups = GROUPS if 'all' in options.groups else list(dict.fromkeys(options.groups))
    if options.pick and groups != ['history']:
        parser.error('--pick применяется только к группе history')
    index = read(DATA / 'manifest.json')
    if options.action == 'verify':
        check_core(index)
    for group in groups:
        if group == 'history':
            handle_history(options, index)
        else:
            for name in ASSETS[group]:
                handle_asset(options, index, name)
    print('Готово.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, BadZipFile, zlib.error, KeyError, subprocess.CalledProcessError) as err:
        sys.exit(f'Остановлено. {err}')
