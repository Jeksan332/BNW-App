#!/usr/bin/env python3
import pathlib,tarfile,gzip,io,json,hashlib,sys
P=pathlib.Path
BASE='29b3907c060cd5b790fb17c49b8bee103ef57d3b042986bbde45df47f3844e1d'
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=P(sys.argv[1]).read_bytes(); assert sha(raw)==BASE
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as t:
 old={}
 for m in t:
  assert m.isfile() and m.name not in old and not m.name.startswith('/') and '..' not in P(m.name).parts
  old[m.name]=t.extractfile(m).read()
assert len(old)==98
new=dict(old)
version_files=('mgu-app.json','package/javascript/diagnostics.js','package/javascript/kit/app-spec.json','package/javascript/view.js','package/npm-shrinkwrap.json','package/package.json','package/rhmiData/application.json')
for n in version_files:
 assert b'0.0.50' in new[n];new[n]=new[n].replace(b'0.0.50',b'0.0.51')
n='package/manifest.json'; b=new[n]; m=json.loads(b); name='de.bmw.infotainment.telematic.provisioning.Provisioning'; assert name not in m['proxies']
# Standard SDK runtime proxy declaration, identical to Robert MGU Store's public manifest and BeeMTube2; no own code reads provisioning values or calls its methods.
add={name:{'instances':'1','broadcasts':['provisioningDataJSON'],'methods':['getValueJSON','setFilterForProvisioningData']}}
needle='    "de.bmw.infotainment.telematic.oapcontroller.OAPController": "*",'
insert=json.dumps(add,indent=2)[2:-2].splitlines(); insert='\n'.join('  '+x for x in insert)+',\n';assert b.count(needle.encode())==1
new[n]=b.replace(needle.encode(),needle.encode()+b'\n'+insert.rstrip('\n').encode()); assert json.loads(new[n])=={'proxies':{**m['proxies'],**add},'services':m['services']}
# Bounded fixed-name app-local metadata probes only; no file reading or enumeration.
p='package/javascript/someip-interface-detail.js'; assert new[p].count(b'const probeCount=10;')==1
new[p]=new[p].replace(b'const probeCount=10;',b'const probeCount=definitions.length;')
assert set(k for k in old if old[k]!=new[k])==set(version_files+(n,p))
buf=io.BytesIO()
with gzip.GzipFile(filename='',mode='wb',fileobj=buf,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.GNU_FORMAT) as t:
 for n,b in new.items():
  i=tarfile.TarInfo(n);i.size=len(b);i.mtime=0;i.mode=0o644;t.addfile(i,io.BytesIO(b))
out=P(sys.argv[2]);out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(buf.getvalue());print(out,len(buf.getvalue()),sha(buf.getvalue()));print('Changed:',*[k for k in old if old[k]!=new[k]],sep='\n')
