"""Encode streamed movie frames. First start director-video and finish director-soundtrack."""
from pathlib import Path
from hashlib import sha256
import time, subprocess, json, os, sys
D = Path('.qa/movie')
out = Path('output/director')
settings = json.loads((D/'export.json').read_text('utf8'))
assert settings['input'] == sha256((out/'Проявление.html').read_bytes()).hexdigest()
cache = Path(settings['cache'])
fps, frames = settings['fps'], settings['frames']
score = json.loads(Path('src/director/score.json').read_text('utf8'))
assert frames == fps*score['duration']
timeline = [';FFMETADATA1']
chapters=score['chapters']+[[score['duration'],'']]
for i,(t,name) in enumerate(chapters[:-1]):
    timeline += ['[CHAPTER]', 'TIMEBASE=1/1000','START='+str(t*1000),
                 'END='+str(chapters[i+1][0]*1000),'title='+name]
(D/'index.ffmeta').write_text('\n'.join(timeline)+'\n',encoding='utf-8')
def encode(mode):
    small = mode!='master'
    analyze = mode=='analyze'
    height = 720 if small else 1080
    size = '1280:720' if small else '1920:1080'
    name = f'Проявление-Горгиппия-{height}p.mp4'
    temp = D / (mode+'.mp4')
    args = ['ffmpeg','-hide_banner','-nostats','-loglevel','error','-y','-filter_threads','2',
            '-threads','2','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-i','pipe:0']
    if not analyze:
        args += ['-i',str(D/'soundtrack.wav')]
        if not small: args += ['-f','ffmetadata','-i',str(D/'index.ffmeta')]
    args += ['-map','0:v:0']
    if not analyze: args += ['-map','1:a:0']
    vf = 'scale='+size+':in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv:flags='+('lanczos' if small else 'bilinear')+',format=yuv420p'
    args += ['-vf',vf,'-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
             '-c:v','libx264','-preset','medium','-threads',('5' if analyze else '8'),
             '-g',str(fps*4),'-bf','3','-profile:v','high','-level:v',('3.1' if small else '4.1')]
    if small:
        args += ['-b:v','390k','-pass','1' if analyze else '2','-passlogfile',str(D/'compact'),
                 '-maxrate','2000k','-bufsize','3600k']
    else:
        args += ['-crf','19','-maxrate','6750k','-bufsize','13500k']
    if analyze: args += ['-an','-f','null','-']
    else:
        args += ['-c:a','aac','-b:a',('96k' if small else '192k'),'-ar','48000',
                 '-metadata','title=Проявление. 50 лет Горгиппии',
                 '-metadata:s:a:0','language=rus','-metadata:s:v:0','language=rus',
                 '-movflags','+faststart']
        if not small: args += ['-map_chapters','2']
        args += [str(temp)]
    start=time.monotonic()
    with (D/(mode+'.log')).open('wb') as log:
        proc=subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=log)
        try:
            for i in range(frames):
                path=cache/f'{i:05}.jpg'
                until=time.monotonic()+210
                while True:
                    try:
                        data=path.read_bytes()
                        break
                    except (FileNotFoundError,PermissionError):
                        if time.monotonic()>until: raise RuntimeError(f'No frame {i}')
                        time.sleep(.18)
                proc.stdin.write(data)
                if (i+1)%300==0:
                    progress={'time':time.strftime('%H:%M:%S'),'count':i+1,'mode':mode,'sec':(i+1)/fps,'fps':round((i+1)/(time.monotonic()-start),1)}
                    (D/(mode+'.json')).write_text(json.dumps(progress))
                    if (i+1)%1800==0:print(progress,flush=True)
        finally:
            proc.stdin.close()
            proc.wait()
    assert proc.returncode==0,(D/(mode+'.log')).read_text('utf8','ignore')[-800:]
    if not analyze:
        meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',temp]))
        video,audio=meta['streams'][:2]
        assert int(video['nb_frames'])==frames and video['height']==height
        assert video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
        assert audio['codec_name']=='aac' and int(audio['sample_rate'])==48000
        assert all(abs(float(s['duration'])-score['duration'])<.025 for s in (video,audio))
        os.replace(temp,out/name)
        print(name,(out/name).stat().st_size,flush=True)
for arg in sys.argv[1:] or ['analyze','master','small']:
    assert arg in ('analyze','master','small')
    encode(arg)

