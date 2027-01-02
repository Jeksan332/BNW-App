#!/usr/bin/env python3
import pathlib,hashlib,tarfile,gzip,io,json,sys
P=pathlib.Path; root=P(__file__).resolve().parent; lock=json.loads((root/'manifest.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
raw=P(sys.argv[1]).read_bytes();assert sha(raw)==lock['base_sha256']
with tarfile.open(fileobj=io.BytesIO(raw)) as t:new={m.name:t.extractfile(m).read() for m in t if m.isfile()}
for k,h in lock['overlay'].items():
 b=(root/'overlay'/k).read_bytes();assert sha(b)==h;new[k]=b
assert sorted(new)==lock['archive_order'];assert {k:sha(v) for k,v in new.items()}==lock['entries']
buf=io.BytesIO()
with gzip.GzipFile(filename='',mode='wb',fileobj=buf,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.GNU_FORMAT) as t:
 for n in lock['archive_order']:
  b=new[n];i=tarfile.TarInfo(n);i.size=len(b);i.mtime=0;i.mode=0o644;t.addfile(i,io.BytesIO(b))
assert sha(buf.getvalue())==lock['sha256'];P(sys.argv[2]).write_bytes(buf.getvalue());print(lock['sha256'])
