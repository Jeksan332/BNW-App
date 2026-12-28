#!/usr/bin/env python3
"""Build ID7/ID8 source-only catalog candidate. SDK is linked from the unit, not distributed.
No native vehicle test is claimed. Preserve .30 app/graphics/audio and identifier.
"""
import argparse, gzip, hashlib, io, json, pathlib, shutil, subprocess, sys, tarfile, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
VERSION='0.0.31'; ID='getproger_eq_config'; TITLE='EQ DSP BMW M'
BASE='821341f05b56a3cdfa6dc710313483b62db49a46794186582bd935e5321d447f'
SDK=['oap-sdk/src/core/OnlineApp.js','oap-sdk/src/logging/logging']
BOOT=b"""'use strict';
// Linked on the head unit by the Store. Only its local donor supplies these modules.
const fs=require('fs'); const path=require('path'); const Module=require('module');
const data=path.resolve(__dirname,'..','..','data');
function log(message){try{if(fs.statSync(data).isDirectory())fs.appendFileSync(path.join(data,'getproger_eq_config.log'),new Date().toISOString()+' SDK_BOOT '+message+'\\n');}catch(e){}}
try {
    log('linked SDK bootstrap started');
    const online=require('oap-sdk/src/core/OnlineApp.js');
    const loggingModule=require('oap-sdk/src/logging/logging');
    const OnlineApp=typeof online==='function'?online:online.OnlineApp;
    const logging=typeof loggingModule.getSDKLogger==='function'?loggingModule:loggingModule.logging;
    if(typeof OnlineApp!=='function'||!logging||typeof logging.getSDKLogger!=='function')throw new Error('incompatible local OAP SDK exports');
    global.__eqdspLinkedSdk={OnlineApp,logging};
    log('local SDK exports available');
    Module._load(path.join(__dirname,'app-runtime.js'),null,false);
} catch(e){log('startup failed: '+String(e&&e.stack||e));throw e;}
"""
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as td:
  w=pathlib.Path(td);ref=w/'previous';subprocess.run([sys.executable,'-B',str(ROOT/'public-release/build.py'),str(ref)],check=True)
  tar=ref/f'{ID}@0.0.30.tgz'; assert sha(tar.read_bytes())==BASE
  stage=w/'source';tree=stage/'package';tree.mkdir(parents=True)
  with tarfile.open(tar) as t:
   for m in t:
    n=pathlib.PurePosixPath(m.name);assert m.isfile() and n.parts[0]=='package' and '..' not in n.parts
    f=tree.joinpath(*n.parts[1:]);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(m).read())
  before={p.relative_to(tree).as_posix():p.read_bytes() for p in tree.rglob('*') if p.is_file()}
  for n in ('package.json','npm-shrinkwrap.json','rhmiData/application.json','javascript/kit/app-spec.json'):
   p=tree/n;o=json.loads(p.read_bytes());target=o['application'] if n=='rhmiData/application.json' else o
   assert target['version']=='0.0.30';target['version']=VERSION
   if n=='package.json':
    o.update(description='ID7/ID8 equalizer; SDK linked locally at installation. Native launch remains unverified.',mguHmi=['ID7','ID8'],files=['package.json','npm-shrinkwrap.json','config','manifest.json','permissions.json','rhmiData','javascript','LICENSE','LICENSE.third-party','THIRD_PARTY_NOTICES.md'])
   p.write_bytes(enc(o))
  p=tree/'javascript/view.js';b=p.read_bytes();assert b.count(b'ID8 \xc2\xb7 0.0.30')==1;p.write_bytes(b.replace(b'ID8 \xc2\xb7 0.0.30',b'ID7 / ID8 \xc2\xb7 0.0.31'))
  p=tree/'javascript/kit/mgu.js';old=b"const { OnlineApp, logging } = require('oap-sdk');";b=p.read_bytes();assert b.count(old)==1;b=b.replace(old,b"const { OnlineApp, logging } = global.__eqdspLinkedSdk;")
  # Do not recreate the cold tap after Home/visibility loss or shutdown.
  old=b"let activeSeen=false, initializedSeen=false, entryStopped=false, pending=null, replay=()=>{};"
  assert b.count(old)==1;b=b.replace(old,b"let activeSeen=false, initializedSeen=false, entryStopped=false, coldTapCancelled=false, pending=null, replay=()=>{};")
  old=b"app.on('changeVisibility', state=>{if(state&&state.visible===false)pending=null;});"
  assert b.count(old)==1;b=b.replace(old,b"app.on('changeVisibility', state=>{if(state&&state.visible===false){pending=null;coldTapCancelled=true;}});")
  # A real cold-start tap must survive a successful but slow registerActive acknowledgement.
  old=b"    if (lastEntry && ['ENTRY_POINT', 'BOOKMARK', 'LUM'].indexOf(String(app.startReason)) >= 0) openEntry(lastEntry);"
  new=b"    if (lastEntry && entryUuids.indexOf(lastEntry) >= 0 && ['ENTRY_POINT', 'BOOKMARK', 'LUM'].indexOf(String(app.startReason)) >= 0) {\r\n        if (!entryStopped && !coldTapCancelled && !pending && !ui.isVisible(mainName) && !opening) pending={uuid:lastEntry,at:Date.now()};\r\n        replay();\r\n    }"
  assert b.count(old)==1;p.write_bytes(b.replace(old,new))
  (tree/'javascript/app.js').rename(tree/'javascript/app-runtime.js')
  after={p.relative_to(tree).as_posix():p.read_bytes() for p in tree.rglob('*') if p.is_file()}
  assert after['javascript/app-runtime.js']==before['javascript/app.js']
  assert set(after)-set(before)=={'javascript/app-runtime.js'} and set(before)-set(after)=={'javascript/app.js'}
  assert {n for n in before.keys()&after.keys() if before[n]!=after[n]}=={'package.json','npm-shrinkwrap.json','rhmiData/application.json','javascript/kit/app-spec.json','javascript/view.js','javascript/kit/mgu.js'}
  assert not any('node_modules' in n or 'oapgen' in n for n in after)
  (stage/'src').mkdir();(stage/'src/entry.js').write_bytes(BOOT)
  (stage/'mgu-app.json').write_bytes(enc({'schema':1,'id':ID,'version':VERSION,'tree':'package','modules':['src/entry.js'],'sdk':SDK,'mguHmi':['ID7','ID8']}))
  artifact=out/(ID+'@'+VERSION+'.tgz')
  with artifact.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
   for x in sorted(stage.rglob('*')):
    if not x.is_file():continue
    data=x.read_bytes();info=tarfile.TarInfo(x.relative_to(stage).as_posix());info.size=len(data);info.mode=0o644;info.mtime=0;t.addfile(info,io.BytesIO(data))
  icon=out/(ID+'.png');shutil.copyfile(ref/(ID+'.png'),icon)
  entry={'title':TITLE,'description':'ID7 / ID8. SDK linked locally on installation; actual head-unit launch not confirmed.','author':'GetProger','icon':icon.name,'iconSha256':sha(icon.read_bytes()),'texts':{'ru':{'title':TITLE,'description':'ID7 / ID8. SDK подключается локально при установке. Запуск на реальном головном устройстве ещё не подтверждён.'}}}
  (out/'mgu-store.json').write_bytes(enc({'apps':{ID:entry}}))
  component={**entry,'id':ID,'kind':'app','version':VERSION,'highest':VERSION,'mguHmi':['ID7','ID8'],'build':'unit','requires':{'mgu-deploy':'0.8.51'},'uninstallable':True,'artifact':{'name':artifact.name,'size':artifact.stat().st_size,'sha256':sha(artifact.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{artifact.name}'}}
  (out/'catalog.json').write_bytes(enc({'schema':2,'components':[component]}))
  print('Source-only package:',artifact,component['artifact']['sha256'])
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);main(p.parse_args().out)
