#!/usr/bin/env python3
"""Reproducible, source-only 0.32: narrow startup snapshot correction on exact 0.31."""
import argparse,gzip,hashlib,io,json,pathlib,subprocess,sys,tarfile,tempfile,shutil
ROOT=pathlib.Path(__file__).resolve().parents[1]; ID='getproger_eq_config'; VERSION='0.0.32'
BASE='d65b0d79b011dbb9211c53f684cc2725a0284540cf66a2738912473f889ecb14'
OLD='07440219e6666be0c2c49aec630a2b6abd98641bccd49cbf87346419b720bd06'
NEW='17fcd3b499e34869cd10883532e8fe01c36551e9fb2edae5d990e3acaf61e95c'
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as td:
  ref=pathlib.Path(td)/'prev';subprocess.run([sys.executable,'-B',str(ROOT/'public-release/build31.py'),str(ref)],check=True)
  artifact=ref/(ID+'@0.0.31.tgz');assert sha(artifact.read_bytes())==BASE
  with tarfile.open(artifact) as t:
   data={}
   for m in t:
    n=pathlib.PurePosixPath(m.name);assert m.isfile() and not n.is_absolute() and '..' not in n.parts and m.name not in data
    data[m.name]=t.extractfile(m).read()
  before=data.copy();n='package/javascript/kit/mgu.js';b=data[n];assert sha(b)==OLD
  old=b"    app.on('changeVisibility', state=>{if(state&&state.visible===false){pending=null;coldTapCancelled=true;}});"
  new="""    let startCompleted=false, visibleSeen=false, initialHiddenSeen=false;
    app.on('changeVisibility', state=>{
        if (!state) return;
        if (state.visible===true) visibleSeen=true;
        if (state.visible!==false) return;
        if (!startCompleted && !visibleSeen && !initialHiddenSeen && !pending &&
            !state.sourceUuid && (!state.reason || String(state.reason)==='UNKNOWN')) {
            initialHiddenSeen=true;
            log.info('initial visibility snapshot: hidden');
            return;
        }
        pending=null;coldTapCancelled=true;
    });""".replace('\n','\r\n').encode()
  assert b.count(old)==1 and b.count(b'    await app.start();\r\n    active();')==1
  data[n]=b.replace(old,new).replace(b'    await app.start();\r\n    active();',b'    await app.start();\r\n    startCompleted=true;\r\n    active();');assert sha(data[n])==NEW
  version_files=['mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js']
  for n in version_files:
   assert data[n].count(b'0.0.31')==1,n;data[n]=data[n].replace(b'0.0.31',VERSION.encode())
  assert set(data)==set(before) and {n for n in data if data[n]!=before[n]}==set(version_files+['package/javascript/kit/mgu.js'])
  assert not any('node_modules' in n or 'oapgen' in n for n in data)
  dst=out/(ID+'@'+VERSION+'.tgz')
  with dst.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
   for n,b in sorted(data.items()):
    m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
  shutil.copyfile(ref/(ID+'.png'),out/(ID+'.png'))
  catalog=json.loads((ref/'catalog.json').read_bytes());c=catalog['components'][0];assert c['id']==ID and len(catalog['components'])==1
  c['version']=c['highest']=VERSION;c['artifact']={'name':dst.name,'size':dst.stat().st_size,'sha256':sha(dst.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{dst.name}'}
  c['description']='ID7 / ID8. Startup candidate; native verification pending.';c['texts']['ru']['description']='ID7 / ID8. Точечное исправление запуска; проверка на реальном MGU ожидается.'
  (out/'catalog.json').write_bytes(enc(catalog));md=json.loads((ref/'mgu-store.json').read_bytes());md['apps'][ID]['description']=c['description'];md['apps'][ID]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_bytes(enc(md))
  print('0.32',dst,sha(dst.read_bytes()))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);main(p.parse_args().out)
