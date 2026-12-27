#!/usr/bin/env python3
"""Offline candidate. Creates only a standalone OAP package, not an installer or access-policy patch."""
import argparse, gzip, hashlib, io, json, pathlib, shutil, tarfile, tempfile, uuid
from native_controls import build_native, BUTTONS
ROOT=pathlib.Path(__file__).resolve().parent.parent
HERE=ROOT/'safe-package'; APP=ROOT/'apps/getproger_eq_config'; BASE_ID='getproger_eq_config'; ID=BASE_ID; VERSION='0.0.28'
IFACE='org.genivi.am.commandinterface.CommandControl'
METHODS=['getListMainSinks','getListMainSinkSoundProperties','setMainSinkSoundProperty']
EVENTS=['volumeChanged','mainSinkSoundPropertyChanged']
RUNTIME='canvas credits display entry-lifecycle startup-trace fonts gauges hmi-text i18n mgu record renderd sheet text-layout themes'.split()
APP_MODULES='appearance audio controls extra-presets gong hu-audio m-style main model native-fallback observed-controls preset-data presets profile-model profile-store storage tabs view volume'.split()
# SDK lifecycle/HMI declarations, not vehicle feature access. Both ID7 and
# ID8 use the app's own native entry point, resource bundles and AppStatus.
# The Store can filter unavailable interfaces on older ID7 as documented.
PLATFORM=json.loads((HERE/'platform-manifest.json').read_text())
MANIFEST={'proxies':{**PLATFORM['proxies'],IFACE:{'instances':['1'],'methods':METHODS,'broadcasts':EVENTS}},
          'services':PLATFORM['services']}
ACL={'masterAccessTable':[],'masterRegistrationTable':[]}

def put(p,obj): p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def copy(src,dst):
    if not src.is_file() or src.is_symlink(): raise ValueError(f'not a regular input: {src}')
    dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst)
def stage(dst):
    # No generic privileged runtime, tools, SDK, diagnostic modules or prior manifest are copied.
    for name in APP_MODULES:
        d=dst/'javascript'/('app.js' if name=='main' else name+'.js');copy(APP/(name+'.js'),d)
    view=dst/'javascript/view.js';view.write_text(view.read_text().replace('0.0.22',VERSION+' LAB' if ID!=BASE_ID else VERSION+' candidate'))
    kit=dst/'javascript/kit'
    for name in RUNTIME:copy(ROOT/'kit/runtime'/(name+'.js'),kit/(name+'.js'))
    copy(HERE/'audio-access.js',kit/'signals.js')
    copy(ROOT/'kit/runtime/locale.json',kit/'locale.json')
    for p in (ROOT/'kit/runtime/fonts').glob('*.json'):copy(p,kit/'fonts'/p.name)
    # Do not let environment variables choose a different endpoint.
    renderer=kit/'renderd.js';renderer.write_text(renderer.read_text().replace("process.env.MGU_RENDERD_SOCKET ? [process.env.MGU_RENDERD_SOCKET] : ",''))
    spec=json.loads((APP/'app.json').read_text());spec={k:spec[k] for k in ('id','title','screens','settings')};spec.update(version=VERSION,config=None,startWidget=None,stateIds={'MAIN':1,'SETTINGS':6})
    spec['screens'][0]['buttons']=[[n,e] for n,e,r in BUTTONS]
    spec['screens'][0]['requireFocusForButtons']=[n for n,e,r in BUTTONS]
    spec['id']=ID
    if ID!=BASE_ID:
        spec['title']='EQ DSP BMW M · LAB';spec['screens'][0]['title']=spec['title']
        font=kit/'fonts.js';font.write_text(font.read_text().replace(BASE_ID,ID))
    put(kit/'app-spec.json',spec)
    # Use only the independently reviewed declarative app layout, static text and icon.
    for p in sorted((HERE/'ui').rglob('*')):
        if p.is_file():
            if p.suffix not in ('.json','.xml','.png'):raise ValueError(p)
            copy(p,dst/'rhmiData'/p.relative_to(HERE/'ui'))
    build_native(dst/'rhmiData')
    app_json=dst/'rhmiData/application.json';app=json.loads(app_json.read_text());app['application']['version']=VERSION;put(app_json,app)
    if ID!=BASE_ID:
        # Isolate all RHMI identities and localized text IDs from the existing installed app.
        original=app['application'];identities=[original[x] for x in ('uuid','stringBundleUuid','resourceBundleUuid')]+[x['uuid'] for x in original['entryPoints']]
        replacements={BASE_ID:ID,BASE_ID.upper():ID.upper(),'EQ DSP BMW M':'EQ DSP BMW M · LAB'}
        replacements.update({x:str(uuid.uuid5(uuid.NAMESPACE_URL,'bnw-app-lab:'+x)) for x in identities})
        for p in (dst/'rhmiData').rglob('*'):
            if p.is_file() and p.suffix in ('.json','.xml'):
                data=p.read_text()
                for a,b in replacements.items():data=data.replace(a,b)
                p.write_text(data)
        icon=dst/'rhmiData/variantGroups/Common/images'/(BASE_ID+'_icon.png');icon.rename(icon.with_name(ID+'_icon.png'))
    put(dst/'manifest.json',MANIFEST);put(dst/'permissions.json',ACL)
    put(dst/'config/base.json',{'rhmiLoadingEnabled':True,'entryPointLoadingEnabled':True,'settings':{ID:{}}})
    put(dst/'package.json',{'name':ID,'version':VERSION,'description':'EQ DSP BMW M audio-only candidate (unverified on head unit)','main':'javascript/app.js','author':'GetProger','license':'MIT','mguHmi':['ID7','ID8'],'engines':{'node':'>=8.7.0'},'oapAppSettings':{'maxDiskUsage':20971520,'cpuLimit':60,'memoryThresholdKB':196608,'priority':'PRIO_LOW','visibility':'FOREGROUND','latencyClass':'FOREGROUND','loggingId':'EQCF','userLoginRequired':False,'backgroundPriority':200,'someipManifest':'manifest.json'}})
    put(dst/'npm-shrinkwrap.json',{'name':ID,'version':VERSION,'lockfileVersion':1})
    for name in ('LICENSE','LICENSE.third-party','THIRD_PARTY_NOTICES.md'):copy(ROOT/name,dst/name)

def validate(dst):
    assert json.loads((dst/'manifest.json').read_text())==MANIFEST
    assert json.loads((dst/'permissions.json').read_text())==ACL
    assert not (dst/'node_modules').exists()
    for p in dst.rglob('*'):
        if p.is_symlink():raise ValueError(p)
        if p.is_file() and any(x in p.relative_to(dst).parts for x in ('tools','someipdefs','node_modules','oapgen','native')):raise ValueError(p)
    for hmi in ('ID7','ID8'):
        for name in ('application.xml','uiDescription.json'):assert (dst/'rhmiData/uiDescriptions'/hmi/name).is_file()
    assert (dst/'javascript/app.js').is_file()

def pack(dst,out):
    with out.open('wb') as f, gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g, tarfile.open(fileobj=g,mode='w',format=tarfile.PAX_FORMAT) as t:
        for p in sorted(dst.rglob('*')):
            if not p.is_file():continue
            b=p.read_bytes();info=tarfile.TarInfo('package/'+p.relative_to(dst).as_posix());info.size=len(b);info.mode=0o644;info.mtime=0;t.addfile(info,io.BytesIO(b))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--out',type=pathlib.Path,required=True);ap.add_argument('--lab',action='store_true',help='separate app identity for controlled testing');args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    if args.lab:ID=BASE_ID+'_lab'
    with tempfile.TemporaryDirectory() as work:
        dst=pathlib.Path(work)/'source';dst.mkdir();stage(dst);validate(dst);out=args.out/f'{ID}@{VERSION}.tgz';pack(dst,out)
        print(out, hashlib.sha256(out.read_bytes()).hexdigest(), out.stat().st_size)
        print('Candidate only; no verified HMI launch on physical hardware.')
