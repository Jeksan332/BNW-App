#!/usr/bin/env python3
"""Build a deterministic SDK-free 0.0.35 candidate from the public 0.0.34 source archive.
Only the own-app startup lifecycle and release metadata are changed.
"""
import argparse, copy, difflib, gzip, hashlib, io, json, os, shutil, tarfile
from pathlib import Path, PurePosixPath

OLD, NEW = '0.0.34', '0.0.35'
ID='getproger_eq_config'
def replace_once(s, old, new):
    assert s.count(old)==1, (old[:120],s.count(old))
    return s.replace(old,new,1)

def startup(s):
    # All strings are the public application source, not BMW SDK code.
    s=replace_once(s,"    const app = new OnlineApp();\n    log.info('starting ' + SPEC.id + ' ' + SPEC.version);","""    const startupAt=Date.now();
    const phase=(name)=>{try{console.error('EQCF '+SPEC.version+' '+name);}catch(e){};log.info('EQ_START '+name);};
    phase('CONSTRUCT');
    const app = new OnlineApp();
    log.info('starting ' + SPEC.id + ' ' + SPEC.version);""")
    # Keep both the early proxy-ready callback and the post-ready attempt on SDKs
    # that report them separately, but only the most recent attempt owns the gate.
    s=replace_once(s,"    const active = () => Promise.resolve().then(() => app.registerActive())\n        .then(() => {activeSeen=true;log.info('registered active');replay();}).catch((e) => {activeSeen=false;pending=null;log.warn('registerActive: ' + e);});","""    let activeAttempt=0, activeRequest=null;
    const active = () => {
        if(entryStopped||activeSeen)return activeRequest||Promise.resolve();
        const attempt=++activeAttempt;
        phase('ACTIVE_REQUEST');
        activeRequest=Promise.resolve().then(()=>app.registerActive()).then(()=>{
            if(attempt!==activeAttempt||entryStopped)return;
            activeSeen=true;phase('ACTIVE_ACK');replay();
        }).catch(e=>{
            if(attempt!==activeAttempt||entryStopped){phase('ACTIVE_STALE_RESULT');return;}
            activeSeen=false;pending=null;phase('ACTIVE_REFUSED');log.warn('registerActive: '+e);
        });
        return activeRequest;
    };""")
    s=replace_once(s,"    let readyTimer;\n    const ready = new Promise((resolve, reject) => {\n        let settled=false;\n        const finish=(reason, error)=>{\n            if(settled)return;settled=true;clearTimeout(readyTimer);\n            if(error)reject(error);else{log.info('EQ_START SDK ready: '+reason);resolve();}\n        };\n        app.once('initialized',()=>finish('event'));\n        readyTimer=setTimeout(()=>finish('timeout',new Error('SDK readiness timeout')),15000);\n        log.info('EQ_START calling SDK start');\n        Promise.resolve().then(()=>app.start()).then(()=>{\n            // Compatibility fallback for SDKs which resolve after making RHMI ready.\n            if(app.rhmiApplication)finish('start promise with RHMI');\n            else log.info('EQ_START start promise resolved without RHMI; waiting for event');\n        }).catch(e=>finish('start rejection',e));\n    });","""    const foregroundReasons=['ENTRY_POINT','BOOKMARK','LUM'];
    const backgroundReasons=['CONFIG_STATE','AUTOSTART','BACKEND','JOYNR_WAKE_UP_ON_CALL','START_WIDGET_DATA_REQUEST'];
    const reasons=()=>{
        let vis;try{vis=app.getVisibilityData&&app.getVisibilityData();}catch(e){}
        return [String(app.startReason||''),String(vis&&vis.reason||'')];
    };
    const foregroundRequested=()=>!!pending||reasons().some(r=>foregroundReasons.indexOf(r)>=0);
    const explicitBackground=()=>!foregroundRequested()&&reasons().some(r=>backgroundReasons.indexOf(r)>=0);
    let readyTimer,readyPoll;
    const ready = new Promise((resolve,reject)=>{
        let settled=false,notified=false,waitingLogged=false;
        const finish=(reason,error)=>{
            if(settled)return;settled=true;clearTimeout(readyTimer);clearInterval(readyPoll);
            app.removeListener('initialized',onInitialized);
            if(error)reject(error);else{phase('SDK_READY_'+reason);resolve();}
        };
        const inspect=(source)=>{
            if(settled||!notified)return;
            if(entryStopped){finish('SHUTDOWN',new Error('SDK start cancelled'));return;}
            if(app.rhmiApplication){finish(source+'_RHMI');return;}
            if(explicitBackground()){finish(source+'_BACKGROUND');return;}
            // A foreground readiness event may precede the actual RHMI. Do not
            // acknowledge a screenless launch as complete or open a foreign UI.
            if(!waitingLogged){waitingLogged=true;phase('WAIT_RHMI');}
            if(!readyPoll)readyPoll=setInterval(()=>inspect('LATE'),50);
        };
        const onInitialized=()=>{notified=true;inspect('EVENT');};
        app.on('initialized',onInitialized);
        readyTimer=setTimeout(()=>finish('TIMEOUT',new Error('SDK/RHMI readiness timeout')),9500);
        phase('START_REQUEST');
        Promise.resolve().then(()=>app.start()).then(()=>{
            notified=true;inspect('PROMISE');
        }).catch(e=>{
            if(!settled)finish('REJECTION',e);
            else {phase('LATE_START_REJECTION');log.warn('SDK start later rejected: '+e);}
        });
    });""")
    s=replace_once(s,"    try{await ready;}catch(e){log.error('EQ_START '+e.message);return;}","    try{await ready;}catch(e){phase('SDK_READY_REFUSED');log.error('EQ_START '+e.message);return;}")
    s=replace_once(s,"        try{await app.initialized();log.info('EQ_START acknowledged without RHMI');}catch(e){log.warn('EQ_START no-RHMI ack: '+e);}","        if(explicitBackground()&&!entryStopped){try{await app.initialized();phase('INIT_ACK_BACKGROUND');}catch(e){phase('INIT_REFUSED');log.warn('EQ_START no-RHMI ack: '+e);}}")
    s=replace_once(s,"    const ui = new Ui(app);","    phase('RHMI_READY');\n    const ui = new Ui(app);")
    s=replace_once(s,"            .then(()=>{mapped[uuid]=true;log.info('EQ_START mapped/registered own entry');});","            .then(()=>{mapped[uuid]=true;phase('ENTRY_REGISTERED');});")
    s=replace_once(s,"    await Promise.all(entryUuids.map(uuid=>registerOwn(uuid).catch(e=>log.error('EQ_START registration failed: '+e))));","""    const refused=Object.create(null);
    const rememberRegistrationFailure=(uuid,e)=>{
        if(/DENIED|PERMISSION|FORBIDDEN|UNAUTHORIZED/i.test(String(e&&e.message||e)))refused[uuid]=true;
        phase('ENTRY_REFUSED');log.error('EQ_START registration failed: '+e);
    };
    await Promise.all(entryUuids.map(uuid=>registerOwn(uuid).catch(e=>rememberRegistrationFailure(uuid,e))));""")
    # Enforce the documented tap deadline and current authorization before every
    # open attempt. No direct-state fallback, false ACK or permission bypass.
    s=replace_once(s,"    const openEntry = (uuid) => {\n        if (entryStopped || !activeSeen || !initializedSeen || entryUuids.indexOf(uuid) === -1 || ui.isVisible(mainName)) return Promise.resolve();\n        if (opening) return opening;   // MainApp can send the same tap twice\n        const generation=entryGeneration;\n        const valid=()=>!entryStopped&&!coldTapCancelled&&generation===entryGeneration;","""    const tapWindow=10000;
    const openEntry = (uuid,requestedAt) => {
        if (entryStopped || !activeSeen || !initializedSeen || refused[uuid] || entryUuids.indexOf(uuid) === -1 || ui.isVisible(mainName)) return Promise.resolve();
        if (opening) return opening;   // MainApp can send the same tap twice
        const generation=entryGeneration;
        const liveSince=typeof requestedAt==='number'?requestedAt:Date.now();
        const valid=()=>!entryStopped&&!coldTapCancelled&&activeSeen&&initializedSeen&&generation===entryGeneration&&Date.now()-liveSince<tapWindow;""")
    s=replace_once(s,"            if(!valid())return Promise.reject(new Error('own open cancelled'));\n            return bounded(()=>ui.rhmi.openEntryState(uuid),3500,'open own entry').catch(e=>{","""            if(!valid())return Promise.reject(new Error('own open cancelled or expired'));
            phase('OPEN_REQUEST');
            return bounded(()=>{if(!valid())throw new Error('own open cancelled or expired');return ui.rhmi.openEntryState(uuid);},3500,'open own entry').catch(e=>{""")
    s=replace_once(s,"        const map = mapped[uuid] ? Promise.resolve() : registerOwn(uuid);\n        opening = map\n            .then(() => (mainState && mainState.updateResources ? bounded(()=>mainState.updateResources(),2500,'main resources').catch(() => {}) : null))\n            .then(() => invokeOpen(3))\n            .then(() => {if(valid())ui._setVisible(mainName, true);})\n            .catch((e) => log.error('open entry state', e))","""        if(!valid())return Promise.resolve();
        const map=mapped[uuid]?Promise.resolve():registerOwn(uuid).catch(e=>{rememberRegistrationFailure(uuid,e);throw e;});
        const isCanvas=SPEC.screens&&SPEC.screens[0]&&SPEC.screens[0].kind==='canvas';
        opening=map
            // Canvas resources are sent with the first rendered frame. Never
            // hold its entry-state request behind image/setting preparation.
            .then(()=>!isCanvas&&mainState&&mainState.updateResources?bounded(()=>mainState.updateResources(),2500,'main resources').catch(()=>{}):null)
            .then(()=>invokeOpen(3))
            .then(()=>{if(valid()){phase('OPEN_OK');ui._setVisible(mainName,true);}})
            .catch(e=>{phase('OPEN_REFUSED');log.error('open entry state',e);})""")
    s=replace_once(s,"    widget.onTap(() => { if (entryUuids[0]) openEntry(entryUuids[0]); });\n    replay=()=>{if(!pending||!activeSeen||!initializedSeen||entryStopped)return;\n        const tap=pending;pending=null;if(Date.now()-tap.at<20000)openEntry(tap.uuid);\n    };","""    widget.onTap(()=>{if(entryUuids[0])openEntry(entryUuids[0],Date.now());});
    replay=()=>{
        if(!pending||!activeSeen||!initializedSeen||entryStopped)return Promise.resolve();
        const tap=pending;pending=null;
        if(Date.now()-tap.at>=tapWindow){phase('TAP_EXPIRED');return Promise.resolve();}
        return openEntry(tap.uuid,tap.at);
    };""")
    # Move the own foreground intent, ACK and open before expensive settings and
    # audio/UI initialization while leaving the UI work itself byte-for-byte.
    start=s.index("    // push every screen's rows to the HMI once (BMW apps do this via")
    end=s.index("    process.on('unhandledRejection'",start)
    before=s[start:end]
    ui_end=before.index("    try { log.info('EQ_START acknowledging initialized')")
    ui_work=before[:ui_end]
    early="""    // Restore only the manager's actual own entry intent. Its age begins at
    // startup, not after the slow UI has finished.
    const lastEntry=app.getLastExecutedEntryPointUuid&&app.getLastExecutedEntryPointUuid();
    let vis;try{vis=app.getVisibilityData&&app.getVisibilityData();}catch(e){}
    const reason=vis&&vis.reason&&vis.reason!=='UNKNOWN'?vis.reason:app.startReason;
    if(lastEntry&&entryUuids.indexOf(lastEntry)>=0&&foregroundReasons.indexOf(String(reason))>=0&&
        !entryStopped&&!coldTapCancelled&&!pending&&!ui.isVisible(mainName)&&!opening)pending={uuid:lastEntry,at:startupAt};
    if(entryStopped)return;
    try{phase('INIT_REQUEST');await bounded(()=>app.initialized(),4000,'initialized acknowledgement');}
    catch(e){pending=null;phase('INIT_REFUSED');log.warn('EQ_START initialization not acknowledged: '+e);return;}
    initializedSeen=true;phase('INIT_ACK');
    // A current foreground tap may still await its latest ACTIVE acknowledgement.
    // Wait only inside that tap's remaining window, never after cancellation.
    if(pending&&!activeSeen&&!entryStopped&&activeRequest){
        const left=tapWindow-(Date.now()-pending.at);
        if(left>0)try{await bounded(()=>activeRequest,left,'active acknowledgement');}catch(e){phase('ACTIVE_TIMEOUT');}
    }
    await replay();
    if(opening)await opening;
    if(entryStopped)return;
    phase('UI_PREPARATION');
"""
    s=s[:start]+early+ui_work+s[end:]
    return s

def boot_markers(s):
    return replace_once(s,"function log(message){try{if(fs.statSync(data).isDirectory())fs.appendFileSync(path.join(data,'getproger_eq_config.log'),new Date().toISOString()+' SDK_BOOT '+message+'\\n');}catch(e){}}",
        "function log(message){try{const phase=message.indexOf('startup failed:')===0?'FAILED':message==='linked SDK bootstrap started'?'START':message==='local SDK exports available'?'EXPORTS_READY':'EVENT';console.error('EQCF 0.0.35 SDK_BOOT_'+phase);}catch(e){}try{if(fs.statSync(data).isDirectory())fs.appendFileSync(path.join(data,'getproger_eq_config.log'),new Date().toISOString()+' SDK_BOOT '+message+'\\n');}catch(e){}}")
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',type=Path,required=True,help='directory with public 0.0.34 assets')
    parser.add_argument('--out',type=Path,required=True)
    a=parser.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    assets=a.out/'assets';assets.mkdir(exist_ok=True)
    archive=a.base/f'{ID}@{OLD}.tgz'
    target=assets/f'{ID}@{NEW}.tgz'
    source_sha=hashlib.sha256(archive.read_bytes()).hexdigest()
    assert source_sha=='5bc8e00260de8dac5b9977d0546a1b7f12005b2c3dc72e38e6c844d23593f71c',source_sha
    version_files={'mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/javascript/kit/app-spec.json','package/rhmiData/application.json'}
    changed={}
    seen=set()
    with tarfile.open(archive,'r:gz') as old, open(target,'wb') as raw:
        with gzip.GzipFile(filename='',mode='wb',fileobj=raw,mtime=0,compresslevel=9) as gz:
            with tarfile.open(mode='w',fileobj=gz,format=tarfile.PAX_FORMAT) as out:
                for m in old.getmembers():
                    path=PurePosixPath(m.name)
                    assert m.name and not path.is_absolute() and '..' not in path.parts and '\\' not in m.name and path.as_posix()==m.name and m.name not in seen, m.name
                    assert m.isfile(),m.name
                    assert path.parts[0] in ('package','src') or m.name=='mgu-app.json',m.name
                    seen.add(m.name)
                    h=copy.copy(m);h.mtime=0;h.uid=h.gid=0;h.uname=h.gname=''
                    if not m.isfile():
                        assert m.isdir(),m.name
                        out.addfile(h);continue
                    data=old.extractfile(m).read()
                    new=data
                    if m.name in version_files:
                        assert data.count(OLD.encode())>=1,m.name
                        new=data.replace(OLD.encode(),NEW.encode())
                    if m.name=='package/javascript/kit/mgu.js':
                        txt=data.decode();crlf='\r\n' in txt;txt=txt.replace('\r\n','\n')
                        patched=startup(txt)
                        new=(patched.replace('\n','\r\n') if crlf else patched).encode()
                        (a.out/'startup35.diff').write_text(''.join(difflib.unified_diff(txt.splitlines(True),patched.splitlines(True),fromfile='mgu.js.0.0.34',tofile='mgu.js.0.0.35')))
                    if m.name=='package/javascript/view.js':
                        old_label=b'ID7 / ID8 \xc2\xb7 '+OLD.encode()
                        assert data.count(old_label)==1,m.name
                        new=data.replace(old_label,b'ID7 / ID8 \xc2\xb7 '+NEW.encode(),1)
                    if m.name=='src/entry.js':
                        new=boot_markers(data.decode()).encode()
                    if new!=data:
                        changed[m.name]={'old':hashlib.sha256(data).hexdigest(),'new':hashlib.sha256(new).hexdigest()}
                    assert 'node_modules/oap-sdk' not in m.name,m.name
                    h.size=len(new);out.addfile(h,io.BytesIO(new))
    assert set(changed)==version_files|{'package/javascript/kit/mgu.js','package/javascript/view.js','src/entry.js'},changed
    digest=hashlib.sha256(target.read_bytes()).hexdigest()
    shutil.copyfile(a.base/f'{ID}.png',assets/f'{ID}.png')
    for fname in ['catalog.json','mgu-store.json']:
        data=json.loads((a.base/fname).read_text())
        d=data['components'][0] if fname=='catalog.json' else data['apps'][ID]
        d['description']='ID7 / ID8. Startup lifecycle regression fixes; physical head-unit launch remains unverified.'
        d['texts']['ru']['description']='ID7 / ID8. Исправления трёх ошибок запуска; реальная работа на MGU пока не подтверждена.'
        if fname=='catalog.json':
            d['version']=d['highest']=NEW
            rec=d['artifact'];rec.update({'name':target.name,'size':target.stat().st_size,'sha256':digest,'url':rec['url'].replace(OLD,NEW)})
        (assets/fname).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    report={'source':archive.name,'source_sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'candidate':target.name,'sha256':digest,'bytes':target.stat().st_size,'changed':changed}
    (a.out/'candidate.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
