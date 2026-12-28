"""Optional refresh only. Python 3 + PyYAML, then node tools/build-library.js <folder>."""
import concurrent.futures, json, pathlib, sys, urllib.request
import yaml
root = pathlib.Path(sys.argv[1])
(root / 'brands').mkdir(parents=True, exist_ok=True)
warhub = '6a6a5b50e1d997e88209e8b1e63510a76274e62c'
mpp = '3dbce76eb67dc99f17b1970ceb386f8a2c816cb9'
paintdex = '4fa7f165db4ed86e2c721e3d0951594df3546fe0'
def fetch(pair):
    url, target = pair
    with urllib.request.urlopen(url, timeout=60) as response:
        data = response.read()
    (root / target).write_bytes(data)
base = 'https://raw.githubusercontent.com/'
with urllib.request.urlopen(f'https://api.github.com/repos/WarHub/warhub-catalog/contents/data/paints/brands?ref={warhub}',timeout=60) as response:
    names = [entry['name'] for entry in json.load(response) if entry['name'].endswith('.yaml')]
urls = [(f'{base}WarHub/warhub-catalog/{warhub}/data/paints/brands/{n}', 'brands/'+n) for n in names]
for n in 'Acrilex AppleBarrel Arteza FolkArt Golden Liquitex TomColor'.split():
    urls.append((f'{base}Arcturus5404/miniature-paints/{mpp}/paints/{n}.md', n+'.md'))
for n in 'ak-interactive army-painter duncan-rhodes green-stuff-world liquitex mig p3 scale-75 tamiya vallejo warhammer'.split():
    urls.append((f'{base}s10-steve/paintdex/{paintdex}/data/paints/{n}.json', 'pd-'+n+'.json'))
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    list(pool.map(fetch, urls))
files = [yaml.load((root/'brands'/n).read_bytes(),Loader=getattr(yaml,'CSafeLoader',yaml.SafeLoader)) for n in sorted(names)]
(root/'all.json').write_text(json.dumps(files),encoding='utf8')
