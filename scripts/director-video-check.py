"""Verify the playable MP4 files, including audio at every cue against the 48 kHz reference mix."""
import json, hashlib, subprocess, re, sys, time
from pathlib import Path
import numpy as np
qa=Path('.qa/movie')
video=Path('output/director')
score=json.loads(Path('src/director/score.json').read_text('utf8'))
audio=json.loads((qa/'sound.json').read_text('utf8'))
cfg=json.loads((qa/'export.json').read_text('utf8'))
proof=Path('docs/proyavlenie/qa-3d/video')
proof.mkdir(exist_ok=True,parents=True)
seconds=score['duration']
rate=audio['rate']
ref=np.memmap(qa/'mix.f32',dtype='<f4',mode='r').reshape(-1,2)
assert ref.shape==(seconds*rate,2)
fps=cfg['fps']
assert len(audio['starts'])==len(score['voice'])
assert len(audio['events'])==len(score['sounds'])
def ff(*args):
    return subprocess.run(['ffmpeg','-hide_banner','-nostats','-loglevel','error','-xerror','-threads','3',
                           '-filter_threads','2',*args],capture_output=True,check=True).stdout

def verify(h):
    name=f'Проявление-Горгиппия-{h}p.mp4'
    path=video/name
    if '--wait' in sys.argv:
        limit=time.monotonic()+1800
        while not path.exists():
            if time.monotonic()>limit: raise TimeoutError(path)
            time.sleep(4)
    picture=json.loads((qa/'picture.json').read_text('utf8'))
    assert picture['input']==cfg['input'] and not picture['problems']
    report={'name':name,'bytes':path.stat().st_size,'input':cfg['input'],'checks':[]}
    def check(test,desc):
        if not test: raise ValueError(f'{name} {desc}')
        report['checks'].append(desc)
    with path.open('rb') as f:
        header=f.read(512*1024)
        f.seek(0)
        report['sha256']=hashlib.file_digest(f,'sha256').hexdigest()
    check(b'moov' in header and (b'mdat' not in header or header.find(b'moov')<header.find(b'mdat')),'Индекс MP4 расположен перед медиаданными')
    media=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-show_chapters','-of','json',path]))
    v,a=media['streams'][:2]
    check(int(v['height'])==h and int(v['width'])*9==h*16 and v['pix_fmt']=='yuv420p' and v['codec_name']=='h264','H.264, формат 16×9 и цвет YUV 4:2:0')
    check(a['codec_name']=='aac' and a['channels']==2 and int(a['sample_rate'])==rate,'AAC, два канала, 48 кГц')
    check(int(v['nb_frames'])==cfg['frames'] and v['r_frame_rate']==v['avg_frame_rate']==str(fps)+'/1','Ровно 10 800 кадров и постоянная частота 30 кадров/с')
    check(all(abs(float(x['duration'])-seconds)<.001 and abs(float(x['start_time']))<.001 for x in (v,a,media['format'])),'Ровно 06:00 от общего нуля звука и изображения')
    if h==1080:
        chapters=[[float(c['start_time']),c['tags']['title']] for c in media['chapters']]
        check(chapters==score['chapters'],'Семь меток глав с названиями из показа')
    else:
        check(path.stat().st_size<24_000_000,'Компактная копия менее 24 МБ')
    report['media']={k:v[k] for k in ('width','height','duration','nb_frames','avg_frame_rate','bit_rate')}
    report['media']['soundRate']=a['bit_rate']
    # Compare the final AAC signal at zero time shift against the stereo mix.
    sound=np.frombuffer(ff('-i',path,'-map','0:a:0','-f','f32le','-'),dtype='<f4').reshape(-1,2)
    check(abs(len(sound)-len(ref))<1024 and np.isfinite(sound).all(),'Полная расшифровка обоих звуковых каналов')
    def agreement(t,duration):
        i=round(rate*t);j=round(rate*(t+duration))
        x=ref[i:j]
        y=sound[i:j]
        return round(float(np.sum(x*y)/np.sqrt(np.sum(x*x)*np.sum(y*y))),5)
    scores=[agreement(x['t'],x['duration']) for x in audio['starts']]
    foley=[agreement(e['t'],.16 if e['name']=='beep' else .35) for e in audio['events']]
    sea=[agreement(t,.6) for t in (1,32.9,82.6,154,158,161,320.9,335,340,350.9)]
    report['zeroLagCorrelation']={'voice':scores,'effects':foley,'ambience':sea}
    print(name,'correlation',min(scores),min(foley),min(sea),flush=True)
    check(min(scores)>.94,'Совпадают все 52 фрагмента речи без сдвига по времени')
    check(min(foley)>.8,'В итоговом звуке проверены 63 интервала с предметными звуками')
    check(min(sea)>.78,'Фон слышен в интервалах между репликами')
    check(np.max(np.abs(sound))<1,'Нет цифрового переполнения в декодированном AAC')
    for t in (336,337,338):
        peak=np.argmax(abs(np.fft.rfft(sound[t*rate:t*rate+4800,0])))
        check(peak==111,f'Сигнал автоспуска 1110 Гц на {t}-й секунде')
    loud=subprocess.run(['ffmpeg','-nostats','-hide_banner','-i',path,'-map','0:a:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],capture_output=True,check=True).stderr.decode('utf8','ignore')
    report['integratedLUFS']=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',loud)[-1])
    report['truePeakDb']=float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS',loud)[-1])
    check(-20<report['integratedLUFS']<-15 and report['truePeakDb']<-.2,'Итоговая громкость и запас до перегрузки')
    frames=np.frombuffer(ff('-i',path,'-map','0:v:0','-vf','scale=64:36:in_range=tv:out_range=pc:flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-'),dtype='uint8').reshape(-1,36,64)
    check(len(frames)==fps*seconds,'Полное покадровое декодирование без ошибок')
    means=frames.mean(axis=(1,2))
    changes=[t for i,(t,scene,*_) in enumerate(score['shots']) if not i or scene!=score['shots'][i-1][1]]+[seconds]
    blank=np.where(means<15)[0]/fps
    bad=[t for t in blank if min(abs(t-c) for c in changes)>.42]
    check(not bad,'Затемнения только в переходах между сценами')
    shots=[]
    for i,(t,scene,n,*_) in enumerate(score['shots']):
        end=score['shots'][i+1][0] if i+1<len(score['shots']) else seconds
        index=round((t+end)*fps/2)
        shots.append({'id':n,'start':t,'mean':round(float(means[index]),1),'contrast':round(float(frames[index].std()),1)})
    check(all(s['contrast']>6 for s in shots),'Различимое изображение в середине каждого из 47 планов')
    report['shots']=shots
    (proof/f'{h}p.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(name,report['bytes'],len(report['checks']),'passed',report['integratedLUFS'],report['truePeakDb'],flush=True)
for height in [1080,720]:
    if '720' not in sys.argv and '1080' not in sys.argv or str(height) in sys.argv: verify(height)

