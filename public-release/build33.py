#!/usr/bin/env python3
"""Source-only EQ DSP 0.33: use locally supplied runner and Vitals-style SDK event/readiness + own entry registration. No SDK redistributable or new car-data interfaces."""
import argparse,gzip,hashlib,io,json,pathlib,subprocess,sys,tarfile,tempfile,shutil
from startup33 import patch
ROOT=pathlib.Path(__file__).resolve().parents[1];ID='getproger_eq_config';VERSION='0.0.33';BASE='02a7ae968670000c12b01d286733e33be3a50f63406a38bb396849e5af995d1f'
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as td:
  ref=pathlib.Path(td)/'prev';subprocess.run([sys.executable,'-B',str(ROOT/'public-release/build32.py'),str(ref)],check=True)
  prev=ref/(ID+'@0.0.32.tgz');assert sha(prev.read_bytes())==BASE
  with tarfile.open(prev) as t:
   data={}
   for m in t:
    n=pathlib.PurePosixPath(m.name);assert m.isfile() and not n.is_absolute() and '..' not in n.parts and m.name not in data
    data[m.name]=t.extractfile(m).read()
  before=data.copy();n='package/javascript/kit/mgu.js';assert sha(data[n])=='17fcd3b499e34869cd10883532e8fe01c36551e9fb2edae5d990e3acaf61e95c';data[n]=patch(data[n])
  version_files=['mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js']
  for n in version_files:
   assert data[n].count(b'0.0.32')==1,n;data[n]=data[n].replace(b'0.0.32',VERSION.encode())
  pkg=json.loads(data['package/package.json']);assert pkg['main']=='javascript/app.js';pkg['main']='javascript/runner.js';data['package/package.json']=enc(pkg)
  assert 'package/javascript/runner.js' not in data and 'package/javascript/runnerConfig.json' not in data
  # Store links and supplies the legitimate runner locally. Do not copy donor code, ACL or broaden interfaces.
  assert set(data)==set(before) and {n for n in data if data[n]!=before[n]}==set(version_files+['package/javascript/kit/mgu.js'])
  assert not any('node_modules' in n or 'oapgen' in n for n in data)
  dst=out/(ID+'@'+VERSION+'.tgz')
  with dst.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
   for n,b in sorted(data.items()):
    m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
  shutil.copyfile(ref/(ID+'.png'),out/(ID+'.png'))
  catalog=json.loads((ref/'catalog.json').read_bytes());c=catalog['components'][0];assert c['id']==ID and len(catalog['components'])==1
  c['version']=c['highest']=VERSION;c['artifact']={'name':dst.name,'size':dst.stat().st_size,'sha256':sha(dst.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{dst.name}'}
  c['description']='ID7 / ID8. Vitals-style startup; native verification pending.';c['texts']['ru']['description']='ID7 / ID8. Запуск по схеме Vitals; проверка на реальном MGU ожидается.'
  (out/'catalog.json').write_bytes(enc(catalog));md=json.loads((ref/'mgu-store.json').read_bytes());md['apps'][ID]['description']=c['description'];md['apps'][ID]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_bytes(enc(md))
  print('0.33',dst,sha(dst.read_bytes()))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);main(p.parse_args().out)
