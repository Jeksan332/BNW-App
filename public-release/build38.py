import gzip, hashlib, io, json, pathlib, tarfile, sys
D=pathlib.Path(__file__).parent
base=pathlib.Path(sys.argv[1]).resolve()
s=lambda x:hashlib.sha256(x).hexdigest()
assert s(base.read_bytes())=='be75cf420ae6cd9e661c390a250de24c51979fc536bb8e15c56223557d074a26'
with tarfile.open(base) as t:
 old={m.name:t.extractfile(m).read() for m in t if m.isfile()}
a=dict(old)
for n in ['package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js','package/javascript/diagnostics.js']:
 assert b'0.0.37' in a[n];a[n]=a[n].replace(b'0.0.37',b'0.0.38')
n='package/package.json';o=json.loads(a[n]);o['main']='javascript/runner.js';o['description']='ID7/ID8; locally linked source package, own bootstrap. Native launch unverified.';a[n]=(json.dumps(o,indent=2)+'\n').encode()
# Own native loader holds native require; linked bundle only gets the SDK exports.
a.pop('package/javascript/app.js');a['package/javascript/runner.js']=b'''\'use strict\';
const report=require('./diagnostics').report;
report('SDK_BOOT_START');
let accepted=false;
global.__eqdspAcceptLinkedSdk=function(sdk){
    if(accepted)throw new Error('SDK bridge invoked twice');
    accepted=true;
    if(!sdk||typeof sdk.OnlineApp!=='function'||!sdk.logging||typeof sdk.logging.getSDKLogger!=='function')throw new Error('incompatible local OAP SDK exports');
    global.__eqdspLinkedSdk=sdk;
    report('SDK_BOOT_EXPORTS_READY');
    try{require('./app-runtime');report('SDK_BOOT_RUNTIME_LOADED');}
    finally{delete global.__eqdspLinkedSdk;}
};
try{require('./app.js');if(!accepted)throw new Error('linked SDK bootstrap not invoked');}
catch(e){report('SDK_BOOT_FAILED',e);throw e;}
finally{delete global.__eqdspAcceptLinkedSdk;}
'''
a['src/entry.js']=b'''\'use strict\';
const online=require('oap-sdk/src/core/OnlineApp.js');
const loggingModule=require('oap-sdk/src/logging/logging');
const OnlineApp=typeof online==='function'?online:online.OnlineApp;
const logging=typeof loggingModule.getSDKLogger==='function'?loggingModule:loggingModule.logging;
if(typeof global.__eqdspAcceptLinkedSdk!=='function')throw new Error('own SDK bootstrap missing');
global.__eqdspAcceptLinkedSdk({OnlineApp,logging});
'''
n='package/javascript/kit/mgu.js';oldline=b"const { OnlineApp, logging } = require('oap-sdk');";assert a[n].count(oldline)==1;a[n]=a[n].replace(oldline,b'const { OnlineApp, logging } = global.__eqdspLinkedSdk;')
a['mgu-app.json']=(json.dumps({'schema':1,'id':'getproger_eq_config','version':'0.0.38','tree':'package','modules':['src/entry.js'],'sdk':['oap-sdk/src/core/OnlineApp.js','oap-sdk/src/logging/logging'],'mguHmi':['ID7','ID8']},indent=2)+'\n').encode()
assert len(set(old)-set(a))==1 and len(set(a)-set(old))==3
assert len([n for n in old if n in a and old[n]!=a[n]])==7
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True);p=out/'getproger_eq_config@0.0.38.tgz'
with p.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
 for n,b in sorted(a.items()):
  m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
oldcat=json.loads((base.parent/'catalog.json').read_bytes());c=oldcat['components'][0];c['version']=c['highest']='0.0.38';c['artifact']={'name':p.name,'size':p.stat().st_size,'sha256':s(p.read_bytes()),'url':'https://github.com/Jeksan332/BNW-App/releases/download/catalog/'+p.name};c['description']='ID7 / ID8. Source linking for the ID8 installer path; native launch not yet verified.';c['texts']['ru']['description']='ID7 / ID8. Локальная линковка SDK для установщика ID8; реальный запуск ещё не подтверждён.'
(out/'catalog.json').write_text(json.dumps(oldcat,indent=2,ensure_ascii=False)+'\n');store=json.loads((base.parent/'mgu-store.json').read_bytes());store['apps'][c['id']]['description']=c['description'];store['apps'][c['id']]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_text(json.dumps(store,indent=2,ensure_ascii=False)+'\n');(out/'getproger_eq_config.png').write_bytes((base.parent/'getproger_eq_config.png').read_bytes());print(s(p.read_bytes()),p.stat().st_size,'unchanged',sum(old.get(n)==b for n,b in a.items()))
