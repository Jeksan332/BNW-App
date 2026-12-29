#!/usr/bin/env python3
"""Build a direct CommonJS SDK-free package from the exact published .35.
No native SDK or donor main is distributed; deploy inserts the local SDK module.
Only cold-entry reason arbitration, bootstrap, and version metadata change."""
import argparse, gzip, hashlib, io, json, pathlib, tarfile, tempfile
ID='getproger_eq_config'; OLD='0.0.35'; VERSION='0.0.36'; BASE='4c2fce4be0d69eb85d4c42c077ecea12aaf41ef904e61e541c7de1e4964a5ad9'
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def one(b,a,c):assert b.count(a)==1,a;return b.replace(a,c)
BOOT="""'use strict';
const fs=require('fs'), path=require('path');
const data=path.resolve(__dirname,'..','..','data');
function log(message){
    try{const phase=message.indexOf('startup failed:')===0?'FAILED':message==='direct SDK bootstrap started'?'START':message==='local SDK exports available'?'EXPORTS_READY':'EVENT';console.error('EQCF 0.0.36 SDK_BOOT_'+phase);}catch(e){}
    try{if(fs.statSync(data).isDirectory())fs.appendFileSync(path.join(data,'getproger_eq_config.log'),new Date().toISOString()+' SDK_BOOT '+message+'\\n');}catch(e){}
}
try{
    log('direct SDK bootstrap started');
    const sdk=require('oap-sdk');
    if(typeof sdk.OnlineApp!=='function'||!sdk.logging||typeof sdk.logging.getSDKLogger!=='function')throw new Error('incompatible local OAP SDK exports');
    log('local SDK exports available');
    require('./app-runtime');
}catch(e){log('startup failed: '+String(e&&e.stack||e));throw e;}
""".encode()
def build(base,output):
    assert sha(base.read_bytes())==BASE
    with tarfile.open(base) as tar:
        rows={}
        for m in tar:
            q=pathlib.PurePosixPath(m.name)
            assert m.isfile() and not q.is_absolute() and '..' not in q.parts and m.name not in rows
            rows[m.name]=tar.extractfile(m).read()
    assert set(n for n in rows if not n.startswith('package/'))=={'mgu-app.json','src/entry.js'}
    orig={k:v for k,v in rows.items() if k.startswith('package/')}; data=dict(orig)
    for n in ['package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json']:
        o=json.loads(data[n]); obj=o['application'] if n.endswith('rhmiData/application.json') else o
        assert obj['version']==OLD;obj['version']=VERSION
        if n=='package/package.json':
            assert o['main']=='javascript/runner.js';o['main']='javascript/app.js';o['description']='ID7/ID8 equalizer; direct OAP entry and local SDK module. Native launch remains unverified.'
        data[n]=enc(o)
    n='package/javascript/kit/mgu.js'; b=data[n]
    b=one(b,b'const { OnlineApp, logging } = global.__eqdspLinkedSdk;',b"const { OnlineApp, logging } = require('oap-sdk');")
    reason_old="""    const reasons=()=>{
        let vis;try{vis=app.getVisibilityData&&app.getVisibilityData();}catch(e){}
        return [String(app.startReason||''),String(vis&&vis.reason||'')];
    };""".replace('\n','\r\n').encode()
    b=one(b,reason_old,b"    const reasons=()=>[String(app.startReason||'')];")
    b=one(b,b"    let vis;try{vis=app.getVisibilityData&&app.getVisibilityData();}catch(e){}\r\n    const reason=vis&&vis.reason&&vis.reason!=='UNKNOWN'?vis.reason:app.startReason;",b"    const reason=app.startReason||''; // MainApp start reason; visibility snapshot is not the launch reason.")
    data[n]=b
    n='package/javascript/view.js';data[n]=one(data[n],b'0.0.35',b'0.0.36')
    data['package/javascript/app.js']=BOOT
    assert {n for n in orig if orig[n]!=data[n]}=={'package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/kit/mgu.js','package/javascript/view.js'}
    assert set(data)-set(orig)=={'package/javascript/app.js'}
    assert not any('node_modules' in n or n.endswith('/runner.js') for n in data)
    assert data['package/permissions.json']==orig['package/permissions.json'] and data['package/manifest.json']==orig['package/manifest.json']
    output.mkdir(parents=True,exist_ok=True)
    artifact=output/(ID+'@'+VERSION+'.tgz')
    with artifact.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
        for n,b in sorted(data.items()):
            i=tarfile.TarInfo(n);i.size=len(b);i.mode=0o644;i.mtime=0;t.addfile(i,io.BytesIO(b))
    icon=output/(ID+'.png');icon.write_bytes(data['package/rhmiData/variantGroups/Common/images/'+ID+'_icon.png'])
    info={'title':'EQ DSP BMW M','description':'ID7 / ID8. Direct OAP entry, local SDK module and cold-launch reason fix. Physical launch unverified.','author':'GetProger','icon':icon.name,'iconSha256':sha(icon.read_bytes()),'texts':{'ru':{'title':'EQ DSP BMW M','description':'ID7 / ID8. Прямой запуск с локальным SDK, исправление причины открытия плитки. Проверка на автомобиле ещё не пройдена.'}}}
    component={**info,'id':ID,'kind':'app','version':VERSION,'highest':VERSION,'mguHmi':['ID7','ID8'],'requires':{'mgu-deploy':'0.8.57'},'uninstallable':True,'artifact':{'name':artifact.name,'size':artifact.stat().st_size,'sha256':sha(artifact.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{artifact.name}'}}
    (output/'catalog.json').write_bytes(enc({'schema':2,'components':[component]}))
    (output/'mgu-store.json').write_bytes(enc({'apps':{ID:info}}))
    print(len(data),'files;',len(orig)-6,'unchanged existing files;',component['artifact'])
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--base',required=True,type=pathlib.Path);a.add_argument('--out',required=True,type=pathlib.Path);o=a.parse_args();build(o.base,o.out)
