"""Offline publish-time integrity gate. Never certifies real hardware by running mocks."""
import argparse,hashlib,io,json,re,tarfile,sys
from pathlib import Path
def digest(b):return hashlib.sha256(b).hexdigest()
def run(archive,lock,claim):
    records=json.loads(Path(lock).read_text()); raw=Path(archive).read_bytes(); sha=digest(raw)
    if sha in records['hardwareRejected']:raise ValueError('this exact package was rejected on the target')
    if claim=='hardware':
        if sha not in [r['archiveSha256'] for r in records['hardwareConfirmed']]:raise ValueError('exact TGZ has no reviewed physical launch evidence')
        return 'there is separate, existing physical evidence for this exact historical binary'
    current=records['recoveryCandidate']
    if claim=='model' and sha!=current['archiveSha256']:raise ValueError('unreviewed candidate bytes')
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        items={}
        for m in t:
            if not m.isfile() or not re.fullmatch(r'package/[-A-Za-z0-9_./]+',m.name) or '..' in m.name.split('/') or m.name in items:raise ValueError('invalid member')
            items[m.name]=t.extractfile(m).read()
        if claim=='model':
            if set(items)!=set('package/'+n for n in current['fileHashes']):raise ValueError('unexpected member set')
            for n,b in items.items():
                if digest(b)!=current['fileHashes'][n[8:]]:raise ValueError('changed '+n[8:])
        for n in current['protectedStartup']:
            if digest(items['package/'+n])!=current['fileHashes'][n]:raise ValueError('startup/security block changed: '+n)
        if any('node_modules' in n or n.endswith(('.so','.bin','.pem','.key')) for n in items):raise ValueError('forbidden bundled dependencies')
        j=lambda n:json.loads(items['package/'+n])
        p=j('package.json');a=j('rhmiData/application.json')['application'];acl=j('permissions.json')
        if not (p['name']==a['name']==current['id'] and p['version']==a['version'] and (claim=='module' or p['version']==current['version']) and p['main']=='javascript/app.js' and p['mguHmi']==['ID8']):raise ValueError('incorrect recovery identity')
        if acl!={'masterAccessTable':[],'masterRegistrationTable':[]}:raise ValueError('old ACL was restored')
        if [x['uuid'] for x in a['entryPoints']]!=[current['entryUuid']]:raise ValueError('tile UUID drift')
    return ('protected startup block unchanged' if claim=='module' else 'matches reviewed recovery artifact')+'; native hardware UNVERIFIED'
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive');p.add_argument('--trusted-lock',required=True,help='reviewed file from a trusted base revision, NOT from the untrusted candidate');p.add_argument('--claim',choices=['module','model','hardware'],default='model');a=p.parse_args()
    try:print(run(a.archive,a.trusted_lock,a.claim))
    except (ValueError,KeyError,OSError) as e:print('BLOCKED:',e,file=sys.stderr);sys.exit(1)
