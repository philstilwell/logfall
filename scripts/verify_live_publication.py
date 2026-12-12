"""Verify a GitHub Pages deployment and its actual public files from a cloud runner."""
import hashlib,json,os,subprocess,time,urllib.error,urllib.request
from pathlib import Path
repository=os.environ['GITHUB_REPOSITORY'];commit=os.environ['GITHUB_SHA']
token=os.environ['GH_TOKEN'];base='https://logfall.com/'
def retrieve(url,authenticated=False):
    headers={'User-Agent':'LogFall live publication verification','Cache-Control':'no-cache'}
    if authenticated: headers.update({'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json'})
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=25) as response:
        if response.status!=200: raise ValueError('Unexpected HTTP status')
        return response.read()
for attempt in range(36):
    latest=json.loads(retrieve(f'https://api.github.com/repos/{repository}/pages/builds/latest',True))
    if latest.get('commit')==commit and latest.get('status')=='built': break
    if latest.get('commit')==commit and latest.get('status')=='errored': raise RuntimeError('Pages deployment failed')
    if attempt==35: raise TimeoutError('Pages has not successfully deployed the expected commit')
    time.sleep(10)
paths={'index.html','features/index.html','map/index.html','sitemap.xml'}
# Verify the public CSS URLs that returning readers actually request.
for css in ('styles.css','map/logfall-map.css','assets/features/three-tier.css'):
    version=hashlib.sha256(Path(css).read_bytes()).hexdigest()[:12]
    paths.add(f'{css}?v={version}')
changed=subprocess.check_output(['git','diff','--name-only',commit+'^',commit],text=True).splitlines()
paths.update(p for p in changed if p.startswith('features/') and p.endswith('/index.html') and Path(p).exists())
paths.update(p for p in changed if p.startswith('assets/features/') and Path(p).is_file())
verified=[]
for path in sorted(paths):
    expected=Path(path.split('?',1)[0]).read_bytes()
    for attempt in range(18):
        try:
            served=retrieve(base+path)
            if served!=expected: raise ValueError('Public bytes do not yet match the deployed commit')
            verified.append({'path':path,'sha256':hashlib.sha256(served).hexdigest()});break
        except (urllib.error.URLError,ValueError):
            if attempt==17: raise
            time.sleep(10)
report={'live_verified':True,'repository':repository,'commit':commit,'pages_status':'built','verified_files':verified}
Path('live-verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
