"""Rebuild the offline viewer. Python 3.10+, optional clang++ for binary STLs.

The disposable build/fastmesh cache holds only compressed geometry. The assembly
and finish maps are verified on every build, including cache hits.
"""
from array import array
from base64 import b64encode
from pathlib import Path
from math import sqrt, atan2, cos, radians
from struct import unpack_from, iter_unpack, pack
from sys import byteorder, maxsize
import hashlib
import json

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
import argparse
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', nargs='?', type=Path, default=ROOT/'show.json')
parser.add_argument('target', nargs='?', type=Path)
parser.add_argument('--cad', action='store_true', help='Geometry iteration without any sliced finish maps')
args = parser.parse_args()
SOURCE = args.source.resolve()
TARGET = args.target or ROOT/('Draft.html' if args.cad else 'Lathe.html')
NATIVE = HERE / 'mesh.cpp'
CACHE = ROOT / 'build' / 'fastmesh' / 'geometry.cache'


def binary_count(data):
    if len(data) >= 84:
        count = unpack_from('<I', data, 80)[0]
        if len(data) == 84 + count * 50:
            return count
    return 0


def triangles(data):
    if binary_count(data):
        for a in iter_unpack('<12x9f2x', memoryview(data)[84:]):
            yield a[:3], a[3:6], a[6:]
    else:
        it = (tuple(map(float, row.split()[1:])) for row in data.decode().splitlines()
              if row.strip().startswith('vertex '))
        yield from zip(it, it, it, strict=True)


def sub(a, b):
    return a[0]-b[0], a[1]-b[1], a[2]-b[2]


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def dot(a, b):
    return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]


def binary(a):
    if byteorder != 'little':
        a.byteswap()
    return a.tobytes()


def encode(path, data):
    # Preserve the original triangles. Split smoothing groups at sharp creases,
    # weight corner normals by the interior angle to avoid fan triangulation bias.
    threshold = cos(radians(29))
    groups = {}
    positions = array('f')
    normals = []
    indices = array('I')
    for tri in triangles(data):
        n = cross(sub(tri[1],tri[0]), sub(tri[2],tri[0]))
        area = sqrt(dot(n,n))
        if area < 1e-12:
            continue
        n = tuple(c/area for c in n)
        for j, pt in enumerate(tri):
            angle = atan2(area, dot(sub(tri[j-1],pt), sub(tri[j-2],pt)))
            corners = groups.setdefault(pt, [])
            for normal, ix in corners:
                if dot(normal, n) >= threshold:
                    break
            else:
                ix = len(normals)
                corners.append((n,ix))
                normals.append([0.,0.,0.])
                positions.extend(pt)
            v = normals[ix]
            for k in range(3):
                v[k] += n[k]*angle
            indices.append(ix)
    snorm = array('h')
    for n in normals:
        s = 32767 / max(1e-9, sqrt(dot(n,n)))
        snorm.extend(round(c*s) for c in n)
    if not indices:
        raise ValueError(f'No triangles in {path}')
    return (pack('<II', len(normals), len(indices)) + binary(positions) +
            binary(indices) + binary(snorm) + bytes(len(snorm)%2*2))


def native_packer():
    # Build in a private directory on a cache miss. Never load executable code
    # from the data cache. Disallow fused operations to match Python rounding.
    if byteorder != 'little' or maxsize < 2**32 or not NATIVE.is_file():
        return None
    import subprocess
    import tempfile
    try:
        import ctypes
        with tempfile.TemporaryDirectory() as tmp:
            lib = Path(tmp) / 'mesh.so'
            subprocess.run(['clang++', '-std=c++17', '-O2', '-ffp-contract=off',
                            '-shared', '-fPIC', str(NATIVE), '-o', str(lib)],
                           check=True, stderr=subprocess.PIPE)
            fn = ctypes.CDLL(str(lib)).pack_mesh
            fn.argtypes = [ctypes.c_char_p, ctypes.c_uint32, ctypes.c_void_p]
            fn.restype = ctypes.c_size_t
    except (ImportError, OSError, subprocess.CalledProcessError):
        return None

    def pack_binary(data, count):
        # 3 vertices per triangle at most, each with 12 position, 4 index,
        # 6 normal bytes. Add an 8-byte header and up to 2 padding bytes.
        out = ctypes.create_string_buffer(10 + 66 * count)
        size = fn(data, count, out)
        return memoryview(out).cast('B')[:size]
    return pack_binary


def compress_meshes(data):
    # Compress independent, byte-aligned DEFLATE blocks in parallel. Browsers
    # expect one gzip member, so only the final block can end the stream.
    from concurrent.futures import ThreadPoolExecutor
    import zlib
    step = 512 * 1024
    view = memoryview(data)

    def block(start):
        compressor = zlib.compressobj(level=4, wbits=-15)
        flush = zlib.Z_FINISH if start + step >= len(view) else zlib.Z_SYNC_FLUSH
        return compressor.compress(view[start:start+step]) + compressor.flush(flush)

    # RFC 1952 header without optional fields, zero timestamp, OS unspecified.
    header = bytes.fromhex('1f 8b 08 00 00 00 00 00 00 ff')
    with ThreadPoolExecutor(max_workers=8) as pool:
        chunks = pool.map(block, range(0, max(1, len(view)), step))
        trailer = pack('<II', zlib.crc32(view), len(view) & 0xffffffff)
        return b''.join([header, *chunks, trailer])


def geometry(files, scene):
    source = NATIVE.read_bytes() if NATIVE.is_file() else b''
    key = hashlib.sha256(scene + Path(__file__).read_bytes() + source).digest()
    try:
        with CACHE.open('rb') as stream:
            if stream.read(32) == key:
                checksum, payload = stream.read(32), stream.read()
                if hashlib.sha256(payload).digest() == checksum:
                    return payload
    except OSError:
        pass

    native = native_packer()
    blobs = bytearray()
    for path, data in files.items():
        count = binary_count(data)
        if native and 0 < count <= 0xffffffff // 3:
            packed = native(data, count)
            if packed:
                blobs.extend(packed)
                continue
        blobs.extend(encode(path, data))
    payload = compress_meshes(blobs)
    # Atomic publication keeps overlapping builds independent. Read-only
    # source trees can still rebuild to another destination without a cache.
    import tempfile
    try:
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=CACHE.parent) as tmp:
            staged = Path(tmp) / CACHE.name
            staged.write_bytes(key + hashlib.sha256(payload).digest() + payload)
            staged.replace(CACHE)
    except OSError:
        pass
    return payload


def build():
    manifest = {'parts': {}} if args.cad else json.loads((HERE/'paths.json').read_text())
    proof = b'' if args.cad else (HERE/'paths.gz').read_bytes()
    if not args.cad and hashlib.sha256(proof).hexdigest() != manifest['paths']:
        raise ValueError('Invalid finish maps. Restore paths.gz or run viewer/bake.py.')
    if not args.cad:
        reference = json.loads((ROOT/'optics/assembled.json').read_text())
        if manifest['plates'] != [plate['sha256'] for plate in reference['plates']]:
            raise ValueError('Finish maps and reference slices disagree.')
    source = SOURCE.read_bytes()
    scene = hashlib.sha256(source)
    records = json.loads(source)
    parts, files, used = [], {}, {}
    for record in records:
        src = SOURCE.parent / record['file']
        if src not in used:
            used[src] = len(files)
            files[src] = src.read_bytes()
        scene.update(files[src])
        info = {k:v for k,v in record.items() if k != 'file'}
        parts.append(dict(info, mesh=used[src]))
    if not args.cad and scene.hexdigest()!=manifest['assembly']:
        raise ValueError('Geometry changed. Recheck placements and regenerate the finish maps.')
    payload = geometry(files, scene.digest())
    vendor = (HERE/'vendor/three.min.js').read_text()
    # Drop the legacy bundle deprecation warning only. Keep the upstream license.
    if vendor.startswith('console.warn('):
        vendor = '!' + vendor.split('\n',1)[1]
    text = ((HERE/'index.html').read_text()
        .replace('/*THREE_LICENSE*/', '/*\n'+(HERE/'vendor/LICENSE').read_text()+'\n*/')
        .replace('/*THREE_BUNDLE*/', vendor)
        .replace('/*STYLE*/',(HERE/'style.css').read_text()+(HERE/'bench.css').read_text())
        .replace('/*SHOP*/',(HERE/'bench.html').read_text())
        .replace('/*SCRIPT*/',(HERE/'viewer.js').read_text())
        .replace('/*BENCH*/','\n'.join((HERE/f).read_text() for f in ('mechanics.js','turning.js','gauge.js','bench.js')))
        .replace('/*KEY55*/',b64encode((ROOT/'layout/55-Dial-key-G.stl').read_bytes()).decode())
        .replace('/*GUIDE*/',(HERE/'guide.js').read_text())
        .replace('/*CUTTING*/',(HERE/'cutting.js').read_text())
        .replace('/*SURFACES*/',(HERE/'surfaces.js').read_text())
        .replace('/*ATLAS*/',json.dumps(manifest['parts']))
        .replace('/*PLAN*/',(ROOT/'plan.json').read_text())
        .replace('/*TRACE*/',(ROOT/'trace.json').read_text())
        .replace('/*PARTS*/',json.dumps(parts).replace('<','\\u003c'))
        .encode('utf-8')
        .replace(b'/*PRINT_DATA*/',b64encode(proof))
        .replace(b'/*MESHES*/',b64encode(payload)))
    TARGET.write_bytes(text)
    print(f'{TARGET.name} · {len(parts)} color bodies · {len(text)/1e6:.2f} MB')


if __name__ == '__main__':
    build()
