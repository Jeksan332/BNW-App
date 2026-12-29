import json,gzip,tarfile,io,hashlib,pathlib,sys
D=pathlib.Path(__file__).parent;base=pathlib.Path(sys.argv[1]).resolve();sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(base.read_bytes())=='6ae2f4a06f1081e3366d8a8ac7bc22c8f3ad7d3fd82f1fe22b0e4be2288d0beb'
with tarfile.open(base) as t:old={x.name:t.extractfile(x).read() for x in t if x.isfile()}
a=dict(old)
for n in ['mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js','package/javascript/diagnostics.js']:
 assert b'0.0.38' in a[n];a[n]=a[n].replace(b'0.0.38',b'0.0.39')
n='package/javascript/diagnostics.js';b=a[n];b=b.replace(b"const fs=require('fs'), cp=require('child_process');",b"const fs=require('fs'), cp=require('child_process');\nconst detail=require('./diagnostic-detail');");b=b.replace(b'SDK_BOOT_START SDK_BOOT_EXPORTS_READY',b'SDK_BOOT_START SDK_PREFLIGHT SDK_START_CONTEXT SDK_START_RESOLVED SDK_START_REJECTED SDK_START_TIMEOUT SDK_START_CANCELLED SDK_INITIALIZED_EVENT SDK_BOOT_EXPORTS_READY');b=b.replace(b"return t;\n}",b"return t+detail.errorDetail(e);\n}");b=b.replace(b'function report(phase,error){',b'function report(phase,error,context){');b=b.replace(b'count>=32',b'count>=48');b=b.replace(b'+phase+errorFields(error);',b"+phase+errorFields(error)+(context?detail.appDetail(context):'')+(phase==='SDK_BOOT_START'?detail.preflightDetail():'');")
assert b'detail.errorDetail' in b and b'detail.appDetail' in b and b'count>=48' in b;a[n]=b;a['package/javascript/diagnostic-detail.js']=(D/'diagnostic-detail39.js').read_bytes()
# Instrument existing callbacks only. No added lifecycle requests, retries, or changes to decision flow.
n='package/javascript/kit/mgu.js';b=a[n]
def one(x,y):
 global b
 assert b.count(x)==1,(x,b.count(x));b=b.replace(x,y)
one(b"    phase('START_REQUEST');",b"    try{report('SDK_START_CONTEXT',null,app);}catch(_){};\r\n        phase('START_REQUEST');")
one(b"const onInitialized=()=>{notified=true;inspect('EVENT');};",b"const onInitialized=()=>{try{report('SDK_INITIALIZED_EVENT',null,app);}catch(_){};notified=true;inspect('EVENT');};")
one(b"readyTimer=setTimeout(()=>finish('TIMEOUT',new Error('SDK/RHMI readiness timeout')),9500);",b"readyTimer=setTimeout(()=>{try{report('SDK_START_TIMEOUT',null,app);}catch(_){};finish('TIMEOUT',new Error('SDK/RHMI readiness timeout'));},9500);")
one(b"if(entryStopped){finish('SHUTDOWN',new Error('SDK start cancelled'));return;}",b"if(entryStopped){try{report('SDK_START_CANCELLED',null,app);}catch(_){};finish('SHUTDOWN',new Error('SDK start cancelled'));return;}")
one(b"            notified=true;inspect('PROMISE');",b"            try{report('SDK_START_RESOLVED',null,app);}catch(_){};notified=true;inspect('PROMISE');")
one(b"            if(!settled)finish('REJECTION',e);",b"            try{report('SDK_START_REJECTED',e,app);}catch(_){};if(!settled)finish('REJECTION',e);")
a[n]=b
# Native runner, SDK source entry, manifest/ACL, audio and all UI apart from display version remain identical.
assert a['package/javascript/runner.js']==old['package/javascript/runner.js'];assert a['src/entry.js']==old['src/entry.js'];assert a['package/permissions.json']==old['package/permissions.json'];assert a['package/manifest.json']==old['package/manifest.json'];assert a['package/javascript/audio.js']==old['package/javascript/audio.js']
changed={k for k in old if a[k]!=old[k]};assert len(changed)==8;assert set(a)-set(old)=={'package/javascript/diagnostic-detail.js'}
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True);p=out/'getproger_eq_config@0.0.39.tgz'
with p.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
 for n,b in sorted(a.items()):
  q=pathlib.PurePosixPath(n);assert not q.is_absolute() and '..' not in q.parts and 'node_modules' not in q.parts;m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
cat=json.loads((base.parent/'catalog.json').read_bytes());c=cat['components'][0];c['version']=c['highest']='0.0.39';c['artifact']={'name':p.name,'size':p.stat().st_size,'sha256':sha(p.read_bytes()),'url':'https://github.com/Jeksan332/BNW-App/releases/download/catalog/'+p.name};c['description']='ID7 / ID8. Diagnostic-only: SDK rejection category and lifecycle context in Save logs. Native launch unverified.';c['texts']['ru']['description']='ID7 / ID8. Диагностика отказа SDK и этапов запуска в Save logs. Запуск на автомобиле не подтверждён.'
(out/'catalog.json').write_text(json.dumps(cat,indent=2,ensure_ascii=False)+'\n');store=json.loads((base.parent/'mgu-store.json').read_bytes());store['apps'][c['id']]['description']=c['description'];store['apps'][c['id']]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_text(json.dumps(store,indent=2,ensure_ascii=False)+'\n');(out/'getproger_eq_config.png').write_bytes((base.parent/'getproger_eq_config.png').read_bytes());print('SHA',sha(p.read_bytes()),'size',p.stat().st_size,'unchanged',len(old)-len(changed),'changed',sorted(changed))
