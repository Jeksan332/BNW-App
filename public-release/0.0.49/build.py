#!/usr/bin/env python3
"""Rebuild the frozen, SDK-free 0.0.49 archive from public 0.0.45. No network."""
from pathlib import Path, PurePosixPath
import argparse, gzip, hashlib, io, json, tarfile
D=Path(__file__).resolve().parent
NAME='getproger_eq_config@0.0.49.tgz'
BASE='c3bb346e773accc75029b6a07065f4bb7bcd23e963e1b40f08bd668ee2ed50e7'
CANDIDATE='12ec521afcf98c3229cff40e338c0e602d006b4093286c3e5a13d1060ede9553'
def need(ok,msg):
    if not ok: raise ValueError(msg)
def sha(b): return hashlib.sha256(b).hexdigest()
def safe(n):
    p=PurePosixPath(n)
    return n==p.as_posix() and not p.is_absolute() and '..' not in p.parts and '\\' not in n and 'node_modules' not in p.parts and bool(p.parts) and (n=='mgu-app.json' or p.parts[0] in ('package','src'))
def unpack(b):
    result={}
    with tarfile.open(fileobj=io.BytesIO(b),mode='r:gz') as t:
        for m in t:
            need(m.isfile() and safe(m.name) and m.name not in result and m.size<=4000000,'unexpected source entry')
            result[m.name]=t.extractfile(m).read()
    return result
def regular_tree(p):
    need(p.is_dir() and not p.is_symlink(),'missing directory')
    names=[]
    for f in p.rglob('*'):
        need(not f.is_symlink(),'unexpected symlink')
        if f.is_dir(): continue
        need(f.is_file(),'nonregular input')
        names.append(f.relative_to(p).as_posix())
    return set(names)
def build(base,out):
    need(not out.exists(),'output directory already exists')
    m=json.loads((D/'manifest.json').read_text())
    need(m['base_sha256']==BASE and m['candidate_sha256']==CANDIDATE,'unexpected manifest hash')
    need(base.is_file() and base.stat().st_size==729061,'incorrect base size')
    raw=base.read_bytes();need(sha(raw)==BASE,'incorrect public base hash')
    source=unpack(raw);need(len(source)==m['base_entries']==96,'base entry count')
    need(regular_tree(D/'overlay')==set(m['overlay']) and len(m['overlay'])==50,'overlay set does not match manifest')
    need(m['removed']==[],'unexpected removal')
    for n in m['removed']: del source[n]
    for n,h in m['overlay'].items():
        need(safe(n),'invalid overlay path'); b=(D/'overlay'/n).read_bytes();need(sha(b)==h,'overlay hash mismatch');source[n]=b
    need(len(source)==98 and {n:sha(b) for n,b in source.items()}==m['entries'],'output entries differ')
    need(len(m['archive_order'])==len(source) and set(m['archive_order'])==set(source),'archive order invalid')
    buf=io.BytesIO()
    with gzip.GzipFile(filename='',mode='wb',fileobj=buf,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.GNU_FORMAT) as t:
        for n in m['archive_order']:
            b=source[n]
            i=tarfile.TarInfo(n);i.size=len(b);i.mtime=0;i.mode=0o644;t.addfile(i,io.BytesIO(b))
    data=buf.getvalue()
    need(len(data)==m['candidate_bytes']==732334 and sha(data)==CANDIDATE and unpack(data)==source,'candidate bytes differ (check Python/zlib)')
    aset={'catalog.json','mgu-store.json','getproger_eq_config.png'}
    need(regular_tree(D/'assets')==set(m['assets'])==aset,'asset set differs')
    assets={n:(D/'assets'/n).read_bytes() for n in aset}
    need(all(sha(b)==m['assets'][n] for n,b in assets.items()),'asset integrity mismatch')
    c=json.loads(assets['catalog.json'])['components']
    need(len(c)==1 and c[0]['id']=='getproger_eq_config' and c[0]['version']==c[0]['highest']=='0.0.49' and c[0]['artifact']['sha256']==CANDIDATE and c[0]['artifact']['size']==len(data) and c[0]['artifact']['name']==NAME and c[0]['iconSha256']==sha(assets['getproger_eq_config.png']),'catalog contract mismatch')
    out.mkdir(parents=True,exist_ok=False)
    (out/NAME).write_bytes(data)
    for n,b in assets.items(): (out/n).write_bytes(b)
    print(NAME,len(data),CANDIDATE)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=Path);p.add_argument('out',type=Path);a=p.parse_args();build(a.base,a.out)
