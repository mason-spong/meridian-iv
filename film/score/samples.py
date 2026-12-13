"""Fetch just the CC0 strings used for this score. Never download an unpinned sample."""
import hashlib, json, os, subprocess
from pathlib import Path
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor

os.chdir(Path(__file__).resolve().parent)
spec=json.loads(Path("strings.json").read_text())
base="https://raw.githubusercontent.com/sgossner/VSCO-2-CE/"+spec["commit"]+"/"
dest=Path('chairs')
dest.mkdir(exist_ok=True)

def sample(name):
    if Path(name).name!=name or not name.endswith('.wav'):
        raise ValueError(name)
    rel,sha=spec['files'][name]
    path=dest/name
    data=path.read_bytes() if path.is_file() else subprocess.check_output(
        ['curl','--proto','=https','-fsSL','--retry','3','--max-time','90',base+quote(rel)])
    if hashlib.sha256(data).hexdigest()!=sha:
        raise ValueError('Sample digest mismatch: '+name)
    if not path.exists():
        path.write_bytes(data)

if __name__=='__main__':
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(sample,spec['files']))
    if set(p.name for p in dest.glob('*.wav'))!=set(spec['files']):
        raise ValueError('Unexpected recordings in chairs/')
    print(len(spec['files']),'string samples verified')
