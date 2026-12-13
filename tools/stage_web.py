"""Split a verified Web ZIP into a Caddy site and Cloudflare Pages assets. Never deploys."""
import argparse
import base64
import hashlib
import json
import re
import subprocess
import zipfile
from pathlib import Path
from urllib.parse import quote

from build import digest, out, require, root, work

PAGES = ('index.html', 'Guide.html')
FILM_URL = 'https://www.youtube.com/watch?v=0kmZ85pZ2b0'
PRINTS = 'Meridian-IV-Prints.zip'
ASSEMBLY = 'Meridian-IV-UNPRINTED.glb'
DEMO = 'Meridian-IV-Demo.zip'
WORKSHOP = 'Meridian-IV-Workshop.zip'
CACHE = 'public, max-age=31536000, immutable'


def verify_inputs(args):
    checksum = (root / 'docs/SHA256SUMS').read_bytes()
    require((out / 'SHA256SUMS').read_bytes() == checksum, 'Unverified release manifest')
    expected = {name: value for value, name in
                (line.split('  ') for line in checksum.decode().splitlines())}
    for name, value in expected.items():
        require(digest((out / name).read_bytes()) == value, 'Release differs: ' + name)
    if not args.check_draft:
        return 'HEAD'

    def api(path):
        return json.loads(subprocess.check_output(['gh', 'api', 'repos/' + args.repo + path]))

    require(api('')['private'], 'Expected private repository')
    drafts = [r for r in api('/releases') if r['tag_name'] == args.tag]
    require(len(drafts) == 1 and drafts[0]['draft'], 'Expected one unpublished draft')
    release = drafts[0]
    expected['SHA256SUMS'] = digest(checksum)
    found = {a['name']: a['digest'] for a in release['assets'] if a['state'] == 'uploaded'}
    for name, value in expected.items():
        require(found.get(name) == 'sha256:' + value, 'Missing or changed draft asset: ' + name)
    commit = release['target_commitish']
    require(re.fullmatch('[a-f0-9]{40}', commit), 'Draft must pin the reviewed commit')
    print('Verified private draft assets and target', commit)
    return commit


def build_site(args):
    commit = verify_inputs(args)
    repo = 'https://github.com/' + args.repo
    release = repo + '/releases/download/' + args.tag + '/'
    base = args.cdn + '/meridian/'
    with zipfile.ZipFile(out / 'Meridian-IV-Web.zip') as z:
        files = {key: z.read(key) for key in z.namelist()}
    for key, asset in [('Workshop.glb', ASSEMBLY), (PRINTS, PRINTS)]:
        require(files[key] == (out / asset).read_bytes(), 'Wrong download: ' + key)

    # Only hashed, runtime dependencies ever reach the CDN. Keep compressed
    # model and layer bytes intact for the in-browser stream decoders.
    cdn, urls = {}, {}
    for key, data in files.items():
        name = Path(key)
        if name.suffix not in ('.js', '.bin', '.webp', '.jpg', '.png', '.svg'):
            continue
        fingerprint = digest(data)[:12]
        if name.suffix in ('.bin', '.js', '.webp'):
            require(key.endswith('-' + fingerprint + name.suffix), key)
            dest = key
        else:
            dest = name.stem + '-' + fingerprint + name.suffix
        require(re.fullmatch(r'[\w-]+\.\w+', dest) and len(data) < 25 * 1024**2, key)
        require(dest not in cdn, 'Duplicate CDN name')
        cdn[dest], urls[key] = data, base + dest

    preview = (root / 'docs/share.jpg').read_bytes()
    preview_name = 'share-' + digest(preview)[:12] + '.jpg'
    cdn[preview_name] = preview

    # Check the exact Git objects behind the guide against the reviewed ZIP.
    tree = subprocess.check_output(['git', 'ls-tree', '-r', commit, '--', 'project/' + work],
                                   cwd=root, text=True)
    objects = {row.split('\t')[1]: row.split()[2] for row in tree.splitlines()}
    linked = set()

    def github_link(match):
        key = match[1]
        if key in PAGES or key.startswith(('#', 'https://')):
            return match[0]
        if key in (PRINTS, 'Workshop.glb'):
            return 'href="' + release + (PRINTS if key == PRINTS else ASSEMBLY) + '"'
        path = 'project/' + work + '/' + key
        data = files[key]
        obj = hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
        require(objects.get(path) == obj, 'Missing or different GitHub file: ' + path)
        linked.add(key)
        kind = 'raw' if key.endswith(('.3mf', '.glb', '.mp4')) else 'blob'
        return f'href="{repo}/{kind}/{args.tag}/{quote(path)}"'

    shell = files['index.html'].decode()
    nav = f'''<nav id="workLinks" aria-label="Project links">
 <a href="{FILM_URL}" target="_blank" rel="noopener">Watch the launch film <span>YouTube ↗</span></a>
 <a href="Guide.html">Build guide <span>↗</span></a>
 <a href="{repo}/blob/{args.tag}/conversations/Transcript.md" target="_blank" rel="noopener">Conversations <span>GitHub ↗</span></a>
 <a href="{release}{PRINTS}">Print projects <span>3MF ZIP ↓</span></a>
 <a href="{repo}/tree/{args.tag}" target="_blank" rel="noopener">Source code <span>GitHub ↗</span></a>
 <a href="{release}{DEMO}">Offline simulator <span>ZIP ↓</span></a>
 <a href="{release}{WORKSHOP}">Full workshop <span>ZIP ↓</span></a>
</nav>'''
    shell, count = re.subn(r'<nav id="workLinks".*?</nav>', nav, shell, flags=re.S)
    require(count == 1 and 'never been 3D printed' in shell, 'Unexpected project menu')
    shell = shell.replace('<head>', f'<head>\n<link rel="preconnect" href="{args.cdn}" crossorigin>')
    canonical = args.site or (args.cdn.replace('https://assets.', 'https://', 1) + '/projects/meridian/')
    shell = shell.replace('</head>', f"""<link rel="canonical" href="{canonical}">
<meta property="og:type" content="website">
<meta property="og:url" content="{canonical}">
<meta property="og:title" content="Meridian № 04 · A lathe in your browser">
<meta property="og:description" content="Turn the crank, cut wax and take the machine apart. An interactive simulation of an unprinted design.">
<meta property="og:image" content="{base}{preview_name}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A navy and brass miniature lathe holding an amber wax blank, rendered in a browser.">
<meta name="twitter:card" content="summary_large_image">
</head>""")
    # Chrome's small in-memory cache did not retain the 7 MB finish blob.
    # Split only oversized startup streams. Never treat a part as a gzip file.
    manifest = re.search(r'const sourceFiles=(.+?),layerFiles=', shell)
    streams = json.loads(manifest[1])
    for section, (key, size) in streams.items():
        data = files[key]
        require(len(data) == size and urls.pop(key) == base + key, key)
        span = 4_900_000
        parts = []
        if size > span:
            del cdn[key]
        for start in range(0, size, span):
            chunk = data[start:start+span]
            name = key if size <= span else f'{section}-{len(parts)}-{digest(chunk)[:12]}.part'
            cdn[name] = chunk
            parts.append([base + name, start, len(chunk)])
        require(b''.join(cdn[url.split('/')[-1]] for url, _, _ in parts) == data, section)
        streams[section] = [parts, size]
    shell = shell[:manifest.start(1)] + json.dumps(streams) + shell[manifest.end(1):]
    loader = (root / 'tools/web_stream.js').read_text()
    shell = shell[:shell.index('async function downloadSection(')] + loader + shell[shell.index('async function layerSource('):]
    for key, url in urls.items():
        if key.endswith(('.bin', '.js', '.webp')):
            require('"' + key + '"' in shell, 'Missing runtime reference: ' + key)
            shell = shell.replace('"' + key + '"', '"' + url + '"')
        if key.endswith('.js'):
            sri = base64.b64encode(hashlib.sha384(files[key]).digest()).decode()
            shell = shell.replace(f'defer src="{url}"',
                                  f'defer crossorigin="anonymous" integrity="sha384-{sri}" src="{url}"')
    require('integrity="sha384-' in shell, 'Missing script integrity')
    pages = {'index.html': shell}
    for page in PAGES[1:]:
        text = re.sub(r'href="([^"]+)"', github_link, files[page].decode())
        text = text.replace('Use the projects in this folder only.', 'Use only the projects linked below.')
        text = text.replace('select a row to open', 'select a row to download')
        def image(match):
            key = match[1]
            loading = 'fetchpriority="high"' if key == 'images/Meridian.jpg' else 'loading="lazy"'
            return f'<img {loading} decoding="async" src="{urls[key]}"'
        pages[page] = re.sub(r'<img src="([^"]+)"', image, text)
    require(len([k for k in linked if k.endswith('.3mf')]) == 10, 'Incomplete project links')
    for page, text in pages.items():
        for ref in re.findall(r'\b(?:href|src)="([^"]+)"', text):
            require(ref in PAGES or ref in (args.cdn, FILM_URL) or ref.startswith(base) or ref.startswith(('#', 'https://', 'data:')), page + ' ' + ref)
        require('Renderer.zip' not in text, 'Unexpected local source archive')
    require(all(base + key in '\n'.join(pages.values()) for key in cdn), 'Unused CDN asset')

    # Plain documents revalidate on every visit. Caddy handles ETags and compression.
    result = {'origin/projects/meridian/' + name: text.encode() for name, text in pages.items()}
    result['meridian.caddy'] = b'header /projects/meridian/* Cache-Control "no-cache"\n'
    headers = '/meridian/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n'
    for name, data in sorted(cdn.items()):
        result['cdn/meridian/' + name] = data
        policy = CACHE + (', no-transform' if name.endswith(('.part', '.bin')) else '')
        headers += f'/meridian/{name}\n  Cache-Control: {policy}\n'
    require(len(cdn) < 100, 'Too many Pages header rules')
    result['cdn/_headers'] = headers.encode()
    result['cdn/404.html'] = b'<!doctype html><title>Missing asset</title>Asset unavailable.'
    result['SHA256SUMS'] = ''.join(digest(data) + '  ' + key + '\n'
                                    for key, data in sorted(result.items())).encode()
    folder = args.output
    folder.mkdir(parents=True, exist_ok=True)
    require(not any(folder.iterdir()), 'Use a new empty staging directory')
    for key, data in result.items():
        target = folder / key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    print('Origin:', sum(len(v.encode()) for v in pages.values()), 'bytes in two HTML documents')
    print('CDN:', len(cdn), 'hashed files.', len(linked), 'verified Git files. No deployment.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', required=True, help='GitHub owner/repository')
    parser.add_argument('--site', help='Canonical HTTPS simulator address with trailing slash')
    parser.add_argument('--cdn', required=True, help='HTTPS asset origin, without a trailing slash')
    parser.add_argument('--tag', default='v0.1.0-review')
    parser.add_argument('--output', type=Path, default=out / 'stage')
    parser.add_argument('--check-draft', action='store_true', help='Verify private GitHub draft via gh')
    args = parser.parse_args()
    require(re.fullmatch(r'[\w-]+/[\w.-]+', args.repo), 'Invalid repository')
    require(re.fullmatch(r'v[0-9][\w.-]*', args.tag), 'Invalid tag')
    require(re.fullmatch(r'https://[a-z0-9.-]+|http://127\.0\.0\.1:[0-9]+', args.cdn), 'Invalid CDN')
    require(not args.site or re.fullmatch(r'https://[a-z0-9.-]+/[a-zA-Z0-9_./-]*/', args.site), 'Invalid site URL')
    build_site(args)
