#!/usr/bin/env python3
import pathlib,tarfile,gzip,io,json,hashlib,sys
P=pathlib.Path
BASE='12ec521afcf98c3229cff40e338c0e602d006b4093286c3e5a13d1060ede9553'
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=P(sys.argv[1]).read_bytes(); assert sha(raw)==BASE
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as t:
 old={}
 for m in t:
  assert m.isfile() and m.name not in old and not m.name.startswith('/') and '..' not in P(m.name).parts
  old[m.name]=t.extractfile(m).read()
assert len(old)==98
new=dict(old)
for n in ('mgu-app.json','package/javascript/diagnostics.js','package/javascript/kit/app-spec.json','package/javascript/view.js','package/npm-shrinkwrap.json','package/package.json','package/rhmiData/application.json'):
 assert b'0.0.49' in new[n];new[n]=new[n].replace(b'0.0.49',b'0.0.50')
n='package/manifest.json'; b=new[n]; m=json.loads(b); prefix='de.bmw.infotainment.telematic.oap.'
a=prefix+'WakeUpOnDemand'; c=prefix+'WodControl'; assert a not in m['proxies'] and c not in m['proxies'];
# The standard MGU Store declares these two SDK lifecycle interfaces for only the current app's UID.
add={a:{'instances':['${userId}'],'methods':['registerParticipant','unregisterParticipant']},c:{'instances':'${userId}','methods':['offerService','stopOfferingService']}}
needle='    "de.bmw.infotainment.telematic.oapcontroller.OAPController": "*",'
insert=json.dumps(add,indent=2)[2:-2].splitlines(); insert='\n'.join('  '+x for x in insert)+',\n';
# Preserve all unchanged original manifest text and layout.
assert b.count(needle.encode())==1;new[n]=b.replace(needle.encode(),insert.encode()+needle.encode()); assert json.loads(new[n])=={'proxies':{**m['proxies'],**add},'services':m['services']}
assert all(old[k]==new[k] for k in old if k not in [n,'mgu-app.json','package/javascript/diagnostics.js','package/javascript/kit/app-spec.json','package/javascript/view.js','package/npm-shrinkwrap.json','package/package.json','package/rhmiData/application.json'])
buf=io.BytesIO()
with gzip.GzipFile(filename='',mode='wb',fileobj=buf,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.GNU_FORMAT) as t:
 for n,b in new.items():
  i=tarfile.TarInfo(n);i.size=len(b);i.mtime=0;i.mode=0o644;t.addfile(i,io.BytesIO(b))
out=P(sys.argv[2]);out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(buf.getvalue());print(out,len(buf.getvalue()),sha(buf.getvalue()));print('Changed:',*[k for k in old if old[k]!=new[k]],sep='\n')
