#!/usr/bin/env python3
"""One public ID8 component. Rebuild reviewed .29 inputs and modify presentation/version only."""
import argparse, hashlib, json, pathlib, shutil, sys, tempfile, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'recovery'))
import gate
sys.path.insert(0,str(ROOT/'safe-package'))
import build as restricted
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def replace(data,before,after):
 assert data.count(before)==1
 return data.replace(before,after)
VERSION='0.0.30'; ID='getproger_eq_config'; TITLE='EQ DSP BMW M'
BASELINE_SHA='0319575c2a2d85d0e7377a323f798545cb8bb9b5a5461ad0a230910db3d152e7'
DESCRIPTION='ID8 equalizer; installation and native launch of this release are not yet confirmed on a physical head unit.'
RU='Эквалайзер ID8. Эта версия проверена на программном стенде; запуск на реальном головном устройстве пока не подтверждён.'
CHANGED={'package.json','npm-shrinkwrap.json','rhmiData/application.json','javascript/kit/app-spec.json','javascript/view.js'}
def hashes(src): return {p.relative_to(src).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in src.rglob('*') if p.is_file()}
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as work:
  w=pathlib.Path(work); original=w/'reference.tgz'; src=w/'source'
  subprocess.run([sys.executable,'-B',str(ROOT/'recovery/build.py'),str(ROOT/'recovery/golden-inputs'),str(original),'--stage',str(src)],check=True)
  assert sha(original.read_bytes())==BASELINE_SHA
  lock=ROOT/'recovery/known-builds.json';gate.run(original,lock,'model')
  before=hashes(src)
  for n in CHANGED-{'javascript/view.js'}:
   p=src/n;o=json.loads(p.read_bytes());target=o['application'] if n=='rhmiData/application.json' else o
   assert target['version']=='0.0.29';target['version']=VERSION
   if n=='package.json':o['description']=DESCRIPTION
   p.write_bytes(enc(o))
  p=src/'javascript/view.js';p.write_bytes(replace(p.read_bytes(),b'0.0.29 Recovery',VERSION.encode()))
  after=hashes(src);assert set(before)==set(after) and {n for n in before if before[n]!=after[n]}==CHANGED
  restricted.validate(src)
  name=f'{ID}@{VERSION}.tgz';artifact=out/name;restricted.pack(src,artifact)
  print(gate.run(artifact,lock,'module'))
  icon=out/f'{ID}.png';shutil.copyfile(src/f'rhmiData/variantGroups/Common/images/{ID}_icon.png',icon)
  entry={'title':TITLE,'description':DESCRIPTION,'author':'GetProger','icon':icon.name,'iconSha256':sha(icon.read_bytes()),'texts':{'ru':{'title':TITLE,'description':RU}}}
  (out/'mgu-store.json').write_bytes(enc({'apps':{ID:entry}}))
  component={**entry,'id':ID,'kind':'app','version':VERSION,'highest':VERSION,'mguHmi':['ID8'],'uninstallable':True,'artifact':{'name':name,'size':artifact.stat().st_size,'sha256':sha(artifact.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{name}'}}
  (out/'catalog.json').write_bytes(enc({'schema':2,'components':[component]}))
  print('Verified exact allowed changes:',sorted(CHANGED));print(name,artifact.stat().st_size,component['artifact']['sha256'])
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);main(p.parse_args().out)
