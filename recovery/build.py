"""Reproducible, SDK-free ID8 recovery; never extract the private archive or carry its SDK/ACL."""
import argparse, io, json, os, re, tarfile, hashlib, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'safe-package')); import build as restricted
VERSION='0.0.29'; ID='getproger_eq_config'
BASE='735edf0306ecb434c2f0654fe37189cf93446c1440b32a89f408ee5022647498'
# LF-normalized hashes of the publicly available .13-equivalent sources at
# db96475cdbc2783409e5857d350450f72f2586ba. Works in a downloaded source zip too.
PUBLIC={'mgu':'bbe246823efc91f01e5905a85f9002f027020b00e88c00fe3ab10cad138055f2','display':'4bcf1ff9c1f13c97bf93038a8127987026ab03a399c4a8ae91c728d88898397d'}
def sha(b): return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def replace(data,before,after):
    assert data.count(before)==1, before
    return data.replace(before,after)
def build(base,out,stage=None):
    from contextlib import nullcontext
    base=Path(base)
    if base.is_dir():
        idx={p.relative_to(base).as_posix():sha(p.read_bytes()) for p in sorted(base.rglob('*')) if p.is_file() and not p.is_symlink()}
        if sha(json.dumps(idx,sort_keys=True,separators=(',',':')).encode())!='925e43e98a05868bbeb80679b92c524366bdcd0dfe2262e17e0d57b79a81d451':raise ValueError('unapproved golden files')
        ctx=nullcontext(None)
    else:
        raw=base.read_bytes()
        if sha(raw)!=BASE:raise ValueError('not the recorded ID8 physical baseline')
        ctx=tarfile.open(fileobj=io.BytesIO(raw))
    with ctx as t:
        if t:
            members={m.name:m for m in t if m.isfile()}
            def old(n):return t.extractfile(members['package/'+n]).read()
        else:
            def old(n):
                b=(base/n).read_bytes()
                if n not in idx or sha(b)!=idx[n]:raise ValueError('untracked input: '+n)
                return b
        files={}
        for name in 'appearance controls extra-presets m-style model preset-data presets profile-model profile-store storage tabs view'.split():
            n='javascript/'+name+'.js';files[n]=old(n)
        for name in 'canvas credits display fonts gauges hmi-text i18n mgu record renderd sheet text-layout themes'.split():
            n='javascript/kit/'+name+'.js';files[n]=old(n)
        for name in 'bold cyrillic gear label light num'.split():
            n='javascript/kit/fonts/'+name+'.json';files[n]=old(n)
        n='javascript/kit/locale.json';files[n]=old(n)
        for n in ('LICENSE','THIRD_PARTY_NOTICES.md','config/base.json'):files[n]=old(n)
        files['LICENSE.third-party']=(root/'LICENSE.third-party').read_bytes()
        for display in ('ID7','ID8'):
            for fn in ('application.xml','uiDescription.json'):
                n='rhmiData/uiDescriptions/'+display+'/'+fn;files[n]=old(n)
        for f in (root/'safe-package/ui/variantGroups/Common/texts').glob('*.json'):
            n='rhmiData/variantGroups/Common/texts/'+f.name;files[n]=old(n)
        n='rhmiData/variantGroups/Common/images/getproger_eq_config_icon.png';files[n]=old(n)
        for n in ('package.json','npm-shrinkwrap.json','rhmiData/application.json','javascript/kit/app-spec.json'):
            # Preserve identity, all entry descriptions and resource UUIDs.
            o=json.loads(old(n)); target=o['application'] if n=='rhmiData/application.json' else o
            assert target['version']=='0.0.13';target['version']=VERSION
            if n=='package.json':
                o['description']='ID8 recovery candidate based on verified 0.0.13 startup; current package not confirmed on hardware'
                o['mguHmi']=['ID8']
            files[n]=enc(o)
        # Exact .13 runtime source is already under MIT in the public history.
        for n in ('mgu','display'):
            f='javascript/kit/'+n+'.js'
            if sha(files[f].replace(b'\r\n',b'\n'))!=PUBLIC[n]:raise ValueError('public source does not match release '+f)
        f='javascript/kit/mgu.js';m=files[f].decode().replace('\r\n','\n')
        # Don't mutate the host SDK's logger. Its frozen property descriptors differ by SDK.
        m=m[:m.index('// The SDK can swallow')]+m[m.index('const log = {};'):]
        # Keep the platform permission boundary; legacy happy path is unchanged.
        # If the SDK explicitly refused, never issue a foreground open. Coalesce
        # only while the same screen is already visible; Home / a later tap still reopens.
        # The same Home tile can arrive before start settles; retain at most one
        # real tap for 20 s, cancel on hide/shutdown. No synthetic foreground open.
        m=replace(m,"const active = () => Promise.resolve()", """let activeSeen=false, initializedSeen=false, entryStopped=false, pending=null, replay=()=>{};
    app.on('entryPointExecute', uuid=>{if(!entryStopped){pending={uuid:uuid,at:Date.now()};replay();}});
    app.on('changeVisibility', state=>{if(state&&state.visible===false)pending=null;});
    app.on('shutdown', ()=>{entryStopped=true;pending=null;});
    app.on('error', ()=>log.warn('SDK reported a warning'));
    const active = () => Promise.resolve()""")
        m=replace(m,".then(() => log.info('registered active')).catch((e) => log.warn('registerActive: ' + e))", ".then(() => {activeSeen=true;log.info('registered active');replay();}).catch((e) => {activeSeen=false;pending=null;log.warn('registerActive: ' + e);})")
        m=replace(m,"await app.initialized();", "try { await app.initialized(); } catch (_) {pending=null;log.warn('initialization not acknowledged; tile remains closed');return;} initializedSeen=true; replay();")
        m=replace(m,'const openEntry = (uuid) => {','const openEntry = (uuid) => {\n        if (entryStopped || !activeSeen || !initializedSeen || entryUuids.indexOf(uuid) === -1 || ui.isVisible(mainName)) return Promise.resolve();')
        a=m.index("    app.on('entryPointExecute', (uuid, reason, name)");b=m.index('    // never let a UI call',a)
        m=m[:a]+"""    replay=()=>{if(!pending||!activeSeen||!initializedSeen||entryStopped)return;
        const tap=pending;pending=null;if(Date.now()-tap.at<20000)openEntry(tap.uuid);
    };

"""+m[b:]
        files[f]=m.replace('\n','\r\n').encode()
        # Prevent configurable extra endpoints. No renderer or OS helper is installed.
        n='javascript/kit/renderd.js';files[n]=replace(files[n],b'process.env.MGU_RENDERD_SOCKET ? [process.env.MGU_RENDERD_SOCKET] : ',b'')
        # Restrict the .13 business/UI shell to the present allowlisted MainSink route.
        n='javascript/app.js';m=old(n)
        m=replace(m,b"const Storage = require('./storage').Storage;\r\n",b'')
        m=replace(m,b'legacy=new Storage(ctx.dataDir, log), ',b'')
        m=replace(m,b'new Audio(ctx.signals, log)',b'new Audio(ctx.signals, log, Observed.bindings())')
        m=replace(m,b'Object.assign({},Observed.bindings(),legacy.state.bindings)',b'Observed.bindings()')
        files[n]=m
        for n in ('audio','observed-controls'):
            files['javascript/'+n+'.js']=(root/'apps/getproger_eq_config'/(n+'.js')).read_bytes()
        files['javascript/kit/signals.js']=(root/'safe-package/audio-access.js').read_bytes()
        n='javascript/view.js';files[n]=replace(files[n],b'ID7 / ID8 \xc2\xb7 0.0.13',b'ID8 \xc2\xb7 0.0.29 Recovery')
        files['manifest.json']=enc(restricted.MANIFEST);files['permissions.json']=enc(restricted.ACL)
        assert not any('/node_modules/' in ('/'+k) or 'diag.' in k or k.endswith(('dids.js','car.js','pack.js','sim.js')) for k in files)
        with TemporaryDirectory() as tmp:
            dst=Path(stage or tmp);dst.mkdir(exist_ok=True,parents=True)
            if list(dst.iterdir()):raise ValueError('stage must be empty')
            for n,b in files.items():
                p=dst/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
            restricted.validate(dst);out=Path(out);out.parent.mkdir(parents=True,exist_ok=True);restricted.pack(dst,out)
        return len(files),sha(Path(out).read_bytes())
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('baseline');p.add_argument('output');p.add_argument('--stage');a=p.parse_args();print(build(a.baseline,a.output,a.stage))
