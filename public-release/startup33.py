"""Narrow lifecycle adaptation inspired by MIT Vitals, grabandrey/idrive-apps 6a42289.
No code from BMW; no new vehicle data access. This only runs our own app lifecycle.
"""
import hashlib

def patch(b):
 s=b.decode().replace('\r\n','\n')
 def rep(a,c):
  nonlocal s
  assert s.count(a)==1,a[:100];s=s.replace(a,c,1)
 rep('''    await app.start();
    startCompleted=true;
    active();''','''    // Vitals (MIT): listen for SDK readiness BEFORE starting it. Some SDKs
    // signal readiness via the event before the start Promise settles.
    let readyTimer;
    const ready = new Promise((resolve, reject) => {
        let settled=false;
        const finish=(reason, error)=>{
            if(settled)return;settled=true;clearTimeout(readyTimer);
            if(error)reject(error);else{log.info('EQ_START SDK ready: '+reason);resolve();}
        };
        app.once('initialized',()=>finish('event'));
        readyTimer=setTimeout(()=>finish('timeout',new Error('SDK readiness timeout')),15000);
        log.info('EQ_START calling SDK start');
        Promise.resolve().then(()=>app.start()).then(()=>{
            // Compatibility fallback for SDKs which resolve after making RHMI ready.
            if(app.rhmiApplication)finish('start promise with RHMI');
            else log.info('EQ_START start promise resolved without RHMI; waiting for event');
        }).catch(e=>finish('start rejection',e));
    });
    try{await ready;}catch(e){log.error('EQ_START '+e.message);return;}
    if(entryStopped)return;
    startCompleted=true;
    active();''')
 rep("            '(see the SDK_ lines above). Idle until MainApp stops it.');\n        return;", "            '(see the SDK_ lines above). Idle until MainApp stops it.');\n        // Acknowledge a successful SDK start with no screen (e.g. background).\n        try{await app.initialized();log.info('EQ_START acknowledged without RHMI');}catch(e){log.warn('EQ_START no-RHMI ack: '+e);}\n        return;")
 rep('''    const mapped = {};
    await Promise.all(entryUuids.map((uuid) => ui.rhmi.mapEntryState(uuid, mainState)
        .then(() => { mapped[uuid] = true; log.info('mapped entry ' + uuid + ' -> ' + mainName); })
        .catch((e) => log.error('map entry state', e))));''','''    const mapped = {};
    const bounded=(fn,ms,label)=>{
        let timer;
        return Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' timeout')),ms);})])
            .then(v=>{clearTimeout(timer);return v;},e=>{clearTimeout(timer);throw e;});
    };
    // Vitals-style registration for this app's declared entry point only.
    // If an older SDK supplies no entry object, keep the known UUID mapping path.
    let discovered=[];
    try{discovered=typeof app.getEntryPoints==='function'?(app.getEntryPoints()||[]):[];}catch(e){log.warn('EQ_START entry discovery: '+e);}
    const registerOwn=(uuid)=>{
        if(entryStopped||entryUuids.indexOf(uuid)<0||!mainState)return Promise.reject(new Error('no own entry/state'));
        let ep;
        try{ep=Array.isArray(discovered)&&discovered.find(p=>p&&p.getDescription&&p.getDescription().uuid===uuid);}catch(e){log.warn('EQ_START invalid discovery: '+e);}
        let work=Promise.resolve();
        if(ep&&typeof ep.init==='function')work=work.then(()=>bounded(()=>ep.init(),2500,'entry init'));
        return work.then(()=>bounded(()=>ui.rhmi.mapEntryState(uuid,mainState),2500,'map own entry'))
            .then(()=>ep&&typeof ep.setAvailability==='function'?bounded(()=>ep.setAvailability('ENABLED'),2500,'enable own entry'):null)
            .then(()=>{mapped[uuid]=true;log.info('EQ_START mapped/registered own entry');});
    };
    await Promise.all(entryUuids.map(uuid=>registerOwn(uuid).catch(e=>log.error('EQ_START registration failed: '+e))));''')
 rep("        const map = mapped[uuid] ? Promise.resolve() : ui.rhmi.mapEntryState(uuid, mainState).then(() => { mapped[uuid] = true; });", "        const map = mapped[uuid] ? Promise.resolve() : registerOwn(uuid);")
 rep(".then(() => (mainState && mainState.updateResources ? mainState.updateResources().catch(() => {}) : null))\n            .then(() => ui.rhmi.openEntryState(uuid))", ".then(() => (mainState && mainState.updateResources ? bounded(()=>mainState.updateResources(),2500,'main resources').catch(() => {}) : null))\n            .then(() => {if(entryStopped||coldTapCancelled)throw new Error('own open cancelled');return bounded(()=>ui.rhmi.openEntryState(uuid),3500,'open own entry');})")
 # A fresh explicit tap always clears initial cancellation; cancellation during open remains respected.
 rep("app.on('entryPointExecute', uuid=>{if(!entryStopped){pending={uuid:uuid,at:Date.now()};replay();}});","app.on('entryPointExecute', uuid=>{if(!entryStopped){coldTapCancelled=false;pending={uuid:uuid,at:Date.now()};replay();}});")
 rep("try { await app.initialized(); } catch (_) {pending=null;log.warn('initialization not acknowledged; tile remains closed');return;} initializedSeen=true; replay();", "try { log.info('EQ_START acknowledging initialized'); await bounded(()=>app.initialized(),4000,'initialized acknowledgement'); } catch (e) {pending=null;log.warn('EQ_START initialization not acknowledged: '+e);return;} initializedSeen=true; replay();")
 rep("    let activeSeen=false, initializedSeen=false, entryStopped=false, coldTapCancelled=false, pending=null, replay=()=>{};", "    let activeSeen=false, initializedSeen=false, entryStopped=false, coldTapCancelled=false, pending=null, replay=()=>{};\n    let ownUuids=[];try{ownUuids=JSON.parse(fs.readFileSync(path.join(APP_ROOT,'rhmiData','application.json'),'utf8')).application.entryPoints.map(e=>e.uuid);}catch(e){log.warn('EQ_START own UUID list unavailable');}")
 rep("if(!entryStopped){coldTapCancelled=false;pending={uuid:uuid,at:Date.now()};replay();}","if(!entryStopped&&ownUuids.indexOf(uuid)>=0){coldTapCancelled=false;pending={uuid:uuid,at:Date.now()};replay();}")
 rep("    const lastEntry = app.getLastExecutedEntryPointUuid && app.getLastExecutedEntryPointUuid();\n    if (lastEntry && entryUuids.indexOf(lastEntry) >= 0 && ['ENTRY_POINT', 'BOOKMARK', 'LUM'].indexOf(String(app.startReason)) >= 0) {", "    const lastEntry = app.getLastExecutedEntryPointUuid && app.getLastExecutedEntryPointUuid();\n    let vis;try{vis=app.getVisibilityData&&app.getVisibilityData();}catch(e){}\n    const reason=vis&&vis.reason&&vis.reason!=='UNKNOWN'?vis.reason:app.startReason;\n    if (lastEntry && entryUuids.indexOf(lastEntry) >= 0 && ['ENTRY_POINT', 'BOOKMARK', 'LUM'].indexOf(String(reason)) >= 0) {")
 rep("let ownUuids=[];try{ownUuids=", "let entryGeneration=0;let ownUuids=[];try{ownUuids=")
 rep("        pending=null;coldTapCancelled=true;\n    });", "        entryGeneration++;pending=null;coldTapCancelled=true;\n    });")
 rep("        const map = mapped[uuid] ? Promise.resolve() : registerOwn(uuid);\n        opening = map", """        const generation=entryGeneration;
        const valid=()=>!entryStopped&&!coldTapCancelled&&generation===entryGeneration;
        const invokeOpen=(tries)=>{
            if(!valid())return Promise.reject(new Error('own open cancelled'));
            return bounded(()=>ui.rhmi.openEntryState(uuid),3500,'open own entry').catch(e=>{
                if(tries>1&&valid()&&/INVALID_UUID|INVALID_COMPONENTID/.test(String(e&&e.message||e))) {
                    log.info('EQ_START transient open refusal; retry own entry');
                    return new Promise(resolve=>setTimeout(resolve,800)).then(()=>invokeOpen(tries-1));
                }
                throw e;
            });
        };
        const map = mapped[uuid] ? Promise.resolve() : registerOwn(uuid);
        opening = map""")
 rep(".then(() => {if(entryStopped||coldTapCancelled)throw new Error('own open cancelled');return bounded(()=>ui.rhmi.openEntryState(uuid),3500,'open own entry');})\n            .then(() => ui._setVisible(mainName, true))", ".then(() => invokeOpen(3))\n            .then(() => {if(valid())ui._setVisible(mainName, true);})")
 # Logging only, no storage of audio or vehicle data.
 rep("app.on('error', ()=>log.warn('SDK reported a warning'));","app.on('error', e=>log.warn('EQ_START SDK warning: '+String(e&&e.message||e||'unknown')));")
 return s.replace('\n','\r\n').encode()
