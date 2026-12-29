#!/usr/bin/env python3
"""Diagnostic-only package; same launch, UI and permissions as .36.
No network, credential, upload, install hooks or SDK. Local journal markers only."""
import argparse,gzip,hashlib,io,json,pathlib,tarfile
HERE=pathlib.Path(__file__).resolve().parent
VERSION='0.0.37';OLD='0.0.36';ID='getproger_eq_config';BASE='a18b5e3bd42786c4fcea699406fc6973a788222501ffb9e2b02f9bb56352d400'
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def one(b,a,c):assert b.count(a)==1,a;return b.replace(a,c)
def build(base,out,helper):
 assert sha(base.read_bytes())==BASE
 with tarfile.open(base) as tar:
  orig={}
  for m in tar:
   q=pathlib.PurePosixPath(m.name);assert m.isfile() and q.parts[0]=='package' and not q.is_absolute() and '..' not in q.parts and m.name not in orig
   orig[m.name]=tar.extractfile(m).read()
 data=dict(orig)
 for n in ['package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json']:
  o=json.loads(data[n]); obj=o['application'] if n.endswith('rhmiData/application.json') else o;assert obj['version']==OLD;obj['version']=VERSION;data[n]=enc(o)
 n='package/javascript/view.js';data[n]=one(data[n],b'0.0.36',b'0.0.37')
 n='package/javascript/app.js';b=data[n]
 b=one(b,b"    try{const phase=message.indexOf('startup failed:')===0?'FAILED':message==='direct SDK bootstrap started'?'START':message==='local SDK exports available'?'EXPORTS_READY':'EVENT';console.error('EQCF 0.0.36 SDK_BOOT_'+phase);}catch(e){}",b"    try{const phase=message.indexOf('startup failed:')===0?'FAILED':message==='direct SDK bootstrap started'?'START':message==='local SDK exports available'?'EXPORTS_READY':'RUNTIME_LOADED';report('SDK_BOOT_'+phase,error);}catch(e){}")
 b=one(b,b'function log(message){',b"""let report=(phase)=>{try{console.error('EQCF 0.0.37 '+phase);}catch(_){}};
try{report=require('./diagnostics').report;}catch(_){}
function log(message,error){""")
 b=one(b,b"    require('./app-runtime');",b"    require('./app-runtime');\n    log('runtime loaded');")
 b=one(b,b"log('startup failed: '+String(e&&e.stack||e));",b"log('startup failed: '+String(e&&e.stack||e),e);")
 data[n]=b
 n='package/javascript/kit/mgu.js';b=data[n]
 b=one(b,b"const sdkLog = logging.getSDKLogger();",b"""let report=(name)=>{try{console.error('EQCF 0.0.37 '+name);}catch(_){}};
try{report=require('../diagnostics').report;}catch(_){}
const sdkLog = logging.getSDKLogger();""".replace(b'\n',b'\r\n'))
 b=one(b,b"const phase=(name)=>{try{console.error('EQCF '+SPEC.version+' '+name);}catch(e){};log.info('EQ_START '+name);};",b"const phase=(name,error)=>{try{report(name,error);}catch(e){};log.info('EQ_START '+name);};")
 b=one(b,b"fileLog('FATAL', 'uncaught: ' + (e && e.stack || e)); process.exit(1);",b"fileLog('FATAL', 'uncaught: ' + (e && e.stack || e)); try{report('UNCAUGHT',e);}catch(_){} process.exit(1);")
 b=one(b,b"fileLog('FATAL', 'start failed: ' + (e && e.stack || e));",b"fileLog('FATAL', 'start failed: ' + (e && e.stack || e)); try{report('START_FATAL',e);}catch(_){}")
 b=one(b,b"app.on('error', e=>log.warn('EQ_START SDK warning: '+String(e&&e.message||e||'unknown')));",b"app.on('error', e=>{try{report('SDK_WARNING',e);}catch(_){} log.warn('EQ_START SDK warning: '+String(e&&e.message||e||'unknown'));});")
 for name in ['ACTIVE_REFUSED','LATE_START_REJECTION','SDK_READY_REFUSED','INIT_REFUSED','ENTRY_REFUSED','OPEN_REFUSED']:
  # Every listed error occurs in a lexical catch callback with e in 0.36.
  a=("phase('%s');"%name).encode(); assert b.count(a)>=1;b=b.replace(a,("phase('%s',e);"%name).encode())
 b=one(b,b"    process.on('unhandledRejection', (e) => log.error('unhandled', e));",b"    phase('UI_DONE');\r\n    process.on('unhandledRejection', (e) => log.error('unhandled', e));")
 data[n]=b;data['package/javascript/diagnostics.js']=helper.read_bytes()
 changed={n for n in orig if orig[n]!=data[n]};assert changed=={'package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js','package/javascript/app.js','package/javascript/kit/mgu.js'}
 assert set(data)-set(orig)=={'package/javascript/diagnostics.js'} and len(orig)-len(changed)==78
 assert not any('node_modules' in n or n.endswith('/runner.js') for n in data)
 out.mkdir(parents=True,exist_ok=True);p=out/(ID+'@'+VERSION+'.tgz')
 with p.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
  for n,b in sorted(data.items()):
   i=tarfile.TarInfo(n);i.size=len(b);i.mode=0o644;i.mtime=0;t.addfile(i,io.BytesIO(b))
 icon=out/(ID+'.png');icon.write_bytes(orig['package/rhmiData/variantGroups/Common/images/'+ID+'_icon.png'])
 info={'title':'EQ DSP BMW M','description':'ID7 / ID8. Diagnostic-only local startup markers for Store logs. Physical launch unverified.','author':'GetProger','icon':icon.name,'iconSha256':sha(icon.read_bytes()),'texts':{'ru':{'title':'EQ DSP BMW M','description':'ID7 / ID8. Диагностическая версия: метки этапов запуска в локальном журнале. Реальный запуск не подтверждён.'}}}
 component={**info,'id':ID,'kind':'app','version':VERSION,'highest':VERSION,'mguHmi':['ID7','ID8'],'requires':{'mgu-deploy':'0.8.57'},'uninstallable':True,'artifact':{'name':p.name,'size':p.stat().st_size,'sha256':sha(p.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{p.name}'}}
 (out/'catalog.json').write_bytes(enc({'schema':2,'components':[component]}));(out/'mgu-store.json').write_bytes(enc({'apps':{ID:info}}))
 print(len(data),'files;',len(orig)-len(changed),'unchanged;',component['artifact'])
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--base',required=True,type=pathlib.Path);p.add_argument('--out',required=True,type=pathlib.Path);p.add_argument('--helper',default=HERE/'diagnostics37.js',type=pathlib.Path);a=p.parse_args();build(a.base,a.out,a.helper)
