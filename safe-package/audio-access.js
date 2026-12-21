'use strict';
// Minimal adapter: only the standard AudioManager's explicitly listed MainSink operations.
// A missing/denied service remains unavailable. No other vehicle service is contacted.
const fs = require('fs');
const path = require('path');
const IFACE = 'org.genivi.am.commandinterface.CommandControl';
const EVENTS = new Set(['volumeChanged', 'mainSinkSoundPropertyChanged']);
const keys = new Set([2,3,4,5,6,7,8,9,10,11,12]);
function create(native, load) {
    const known = new WeakSet();
    let chain = Promise.resolve();
    function tick(fn) {
        const run = () => new Promise((ok, no) => setImmediate(() => Promise.resolve().then(fn).then(ok,no)));
        const next = chain.then(run, run); chain = next.catch(() => {}); return next;
    }
    function valid(p) { if (!p || !known.has(p)) throw Error('Audio service unavailable'); }
    return {
        async proxy(iface, instance) {
            if (iface !== IFACE || String(instance) !== '1' || !native) throw Error('Audio service unavailable');
            // Return an opaque handle, not a native proxy capable of arbitrary calls.
            const p = await tick(async () => { const p = await native.buildProxy(load(), '1'); await p.init(); return p; });
            const handle = {}; known.add(handle); handles.set(handle,p); return handle;
        },
        async call(p, method, params, timeout) {
            valid(p); params = params || {};
            const only = (actual,expected) => Object.keys(actual).sort().join(',') === expected.sort().join(',');
            let args;
            if(method==='getListMainSinks' && only(params,[])) args={};
            else if(method==='getListMainSinkSoundProperties' && only(params,['sinkID']) && params.sinkID===1) args={sinkID:1};
            else if(method==='setMainSinkSoundProperty' && only(params,['sinkID','soundProperty']) && params.sinkID===1 && params.soundProperty && only(params.soundProperty,['type','value']) && keys.has(params.soundProperty.type) && Number.isInteger(params.soundProperty.value) && params.soundProperty.value>=-10 && params.soundProperty.value<=10) args={sinkID:1,soundProperty:{type:params.soundProperty.type,value:params.soundProperty.value}};
            else throw Error('Audio operation unavailable');
            return tick(() => handles.get(p).callMethod(method,args,Math.max(100,Math.min(3000,Number(timeout)||2000))));
        },
        async on(p, name, fn) { valid(p); if(!EVENTS.has(name)||typeof fn!=='function') throw Error('Audio event unavailable');
            return tick(() => handles.get(p).subscribe({name,onReceive:fn})); },
    };
}
const handles = new WeakMap();
let native;try { native=require('someip'); } catch (_) {}
const config = () => JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','..','someipInterfaces',IFACE.replace(/\./g,'_')+'.json'),'utf8'));
module.exports = create(native,config);
module.exports.create = create;
