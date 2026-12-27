"""Rebuild both voice-only listening copies from the 52 embedded cues. No TTS calls."""
from base64 import b64encode
from pathlib import Path
from hashlib import sha256
import json
import re
import subprocess

out = Path('output/director')
src = Path('src/director')
reports = Path('docs/proyavlenie/qa-3d/director')
score = json.loads((src / 'score.json').read_text('utf-8'))
rate = 44100
frame = 4  # mono float
entries = score['voice']
report = dict(sha256=sha256((out / 'Проявление.html').read_bytes()).hexdigest(),
              voice='Grigory - Warm and Unhurried', model='ElevenLabs v4',
              rate=rate, checks=[], errors=[], cues=[], files={})

def check(ok, name):
    if not ok:
        raise ValueError(name)
    report['checks'].append(name)
    print(name)

def seconds(n):
    return round(n / (frame * rate), 5)

def samples(t):
    return round(t * rate) * frame

def ffmpeg(*args, data=None):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', '-y', *args],
                          input=data, capture_output=True, check=True)

def read_audio(path):
    f = ffmpeg('-i', path, '-af', 'ebur128=peak=true:framelog=verbose',
               '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-')
    log = f.stderr.decode('utf-8', 'ignore')
    value = lambda pattern: float(re.findall(pattern, log)[-1])
    stats = dict(sha256=sha256(path.read_bytes()).hexdigest(), seconds=seconds(len(f.stdout)),
                 lufs=value(r'I:\s+(-?[\d.]+) LUFS'), dBTP=value(r'Peak:\s+(-?[\d.]+) dBFS'))
    return f.stdout, stats

def export(name, data, title):
    path = out / name
    ffmpeg('-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
           '-codec:a', 'libmp3lame', '-b:a', '160k', '-id3v2_version', '3',
           '-metadata', 'title='+title, '-metadata', 'album=Проявление. 50 лет Горгиппии',
           '-metadata', 'artist=Grigory · ElevenLabs', path, data=data)
    pcm, stats = read_audio(path)
    check(len(pcm)==len(data) and -23 < stats['lufs'] < -17 and stats['dBTP'] < -1,
          f"{name} · {stats['seconds']} с · {stats['lufs']} LUFS · {stats['dBTP']} dBTP")
    report['files'][name] = stats
    return pcm

def chapter(t):
    return max(a for a,_ in score['chapters'] if a<=t)

tracks = [src / 'voices' / f'{i:03}.mp3' for i in range(1,len(entries)+1)]
check(sorted((src / 'voices').glob('*.mp3')) == tracks, 'У каждой реплики свой номер и файл')
sync = bytearray(samples(score['duration']))
review = bytearray(samples(.36))
last = 0
for n, (path, (t, end, text)) in enumerate(zip(tracks,entries),1):
    audio, info = read_audio(path)
    i = samples(t)
    tail = i + len(audio)
    if i < last or tail > samples(end-.04):
        raise ValueError(f'Проверить границы реплики {n}')
    info.update(id=n, start=t, end=seconds(tail), margin=round(end-seconds(tail),5),
                review=seconds(len(review)))
    sync[i:tail] = audio
    last = tail
    review.extend(audio)
    if n < len(entries):
        next_start = entries[n][0]
        pause = 1.65 if n in (22,49) else 1.05 if chapter(next_start)!=chapter(t) else .68 if text.endswith('?') else .49
    else:
        pause = .94
    review.extend(bytes(samples(pause)))
    report['cues'].append(info)
check(last<len(sync) and len(report['cues'])==len(entries), 'Все реплики помещаются в свои интервалы без наложений и обрезки')
check(all(-23 < c['lufs'] < -17 and c['dBTP'] < -1 for c in report['cues']), 'Проверены громкость и истинные пики 52 файлов')
html = (out / 'Проявление.html').read_bytes()
check(all(b64encode(p.read_bytes()) in html for p in tracks), 'Внутри автономного HTML все 52 исходных MP3')
full = export('Голос-06-00.mp3', sync, 'Шесть минут, чтобы увидеть музей · голос с паузами')
export('Григорий.mp3', review, 'Проявление · дикторский текст для прослушивания')
check(all(not any(full[samples(a):samples(b)]) for a,b in [(153,163),(335,343.9)]),
      'В дорожке голоса сохранены тишина на странице сборника и место для затвора')
reports.mkdir(parents=True,exist_ok=True)
(reports / 'voice.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

