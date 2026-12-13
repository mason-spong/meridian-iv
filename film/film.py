"""Build the Meridian production study. Run with --help for the individual stages."""
from pathlib import Path
import argparse, os, subprocess as sp, sys, zipfile, json
os.chdir(Path(__file__).resolve().parent)
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('stage',choices=['proof','music','frames','audio','encode','all'])
parser.add_argument('--width',type=int,default=640)
args=parser.parse_args()
out=Path('out')
out.mkdir(exist_ok=True)
def run(*cmd):
    print('>',*cmd,flush=True)
    sp.run(cmd,check=True)

if args.stage in ('proof','audio','frames','all'):
    with zipfile.ZipFile('../dist/Meridian-IV-Workshop.zip') as z:
        (out/'Workshop.html').write_bytes(z.read('Meridian-IV-Workshop/Workshop.html'))
if args.stage in ('audio','all','music'):
    for script in ['score/samples.py','score/escapement.py','sound/foley.py','score/arrange.py']:
        run(sys.executable,script)
if args.stage in ('audio','all'):
    for part in ['opening','mount','contacts']:
        run('node','sound/'+part+'.cjs')
    run(sys.executable,'mix.py')
if args.stage in ('proof','frames','all'):
    run('node','render.cjs',str(args.width),*([] if args.stage=='proof' else ['--full']))
if args.stage in ('encode','all'):
    for frame in range(1632):
        if not (out/'frames'/f'{frame:05}.jpg').is_file():
            raise RuntimeError('Missing frame '+str(frame))
    target='out/Meridian-study.mp4'
    run('ffmpeg','-v','error','-y','-framerate','24','-i','out/frames/%05d.jpg','-i','out/mix.wav',
        '-vf','scale=iw:ih:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:v','libx264','-crf','16','-preset','fast','-af','apad=pad_dur=8',
        '-c:a','aac','-b:a','320k','-movflags','+faststart',target)
    video,audio=json.loads(sp.check_output(['ffprobe','-v','error','-of','json','-show_streams',target]))['streams']
    if int(video['nb_frames'])!=1632 or video['r_frame_rate']!='24/1' or any(abs(float(s['duration'])-68)>.001 for s in (audio,video)):
        raise RuntimeError('Unexpected film duration or frame rate')
    print(target,video['width'],video['height'],'24 fps, 68 seconds')
