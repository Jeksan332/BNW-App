'use strict';
// Local diagnostic channel only. Never transmit network data or execute a shell.
const fs=require('fs'), cp=require('child_process');
const detail=require('./diagnostic-detail');
const tail=require('./diagnostic-tail');
const phases=new Set(('SDK_BOOT_START SDK_PREFLIGHT SDK_START_CONTEXT SDK_START_RESOLVED SDK_START_REJECTED SDK_START_TIMEOUT SDK_START_CANCELLED SDK_INITIALIZED_EVENT SDK_BOOT_EXPORTS_READY SDK_BOOT_FAILED SDK_BOOT_RUNTIME_LOADED CONSTRUCT ACTIVE_REQUEST ACTIVE_ACK ACTIVE_STALE_RESULT ACTIVE_REFUSED START_REQUEST WAIT_RHMI SDK_READY_EVENT_RHMI SDK_READY_EVENT_BACKGROUND SDK_READY_PROMISE_RHMI SDK_READY_PROMISE_BACKGROUND SDK_READY_LATE_RHMI SDK_READY_LATE_BACKGROUND SDK_READY_REFUSED LATE_START_REJECTION RHMI_READY ENTRY_REGISTERED ENTRY_REFUSED INIT_REQUEST INIT_ACK INIT_ACK_BACKGROUND INIT_REFUSED OPEN_REQUEST OPEN_OK OPEN_REFUSED TAP_EXPIRED ACTIVE_TIMEOUT UI_PREPARATION SDK_WARNING START_FATAL UNCAUGHT UI_DONE').split(' '));
const names=new Set(['Error','TypeError','ReferenceError','SyntaxError','RangeError','URIError','EvalError','AssertionError']);
const codes=new Set(['EACCES','EPERM','ENOENT','EIO','EISDIR','ENOTDIR','ENOSPC','ETIMEDOUT','ECONNREFUSED','ECONNRESET','EPIPE','MODULE_NOT_FOUND','ERR_REQUIRE_ESM','ERR_INVALID_ARG_TYPE','INVALID_UUID','INVALID_COMPONENTID','INVALID_VALUE','NOT_READY','PERMISSION_DENIED','DENIED','FORBIDDEN','UNAUTHORIZED','RESOURCE_ERROR']);
function safeGet(o,k){try{return o&&o[k];}catch(_){return null;}}
function errorFields(e){
    if(!e)return '';
    const n=safeGet(e,'name'), c=safeGet(e,'code'), s=safeGet(e,'stack');
    let t=' error='+(names.has(n)?n:'OTHER')+' code='+(codes.has(c)?c:'OTHER');
    if(typeof s==='string'){
        const m=s.slice(0,8000).match(/(?:^|[\s(\/])javascript\/(?:kit\/)?([a-z0-9_-]{1,48}\.js):(\d{1,6}):(\d{1,6})/im);
        if(m)t+=' at='+(require('./owned-file').knownJs(m[1])?m[1]:'OTHER.js')+':'+m[2]+':'+m[3];
    }
    return t+detail.errorDetail(e);
}
function makeReporter(deps){
    const access=deps.access, run=deps.run, output=deps.output, identity=deps.identity;
    let count=0, queue=[], busy=false, disabled=false, executable, terminalAttempted=false;
    const paths=['/usr/bin/logger','/bin/logger'];
    const send=(line,cb)=>{
        if(disabled){cb();return;}
        if(!executable){
            executable=paths.find(p=>{try{access(p);return true;}catch(_){return false;}});
            if(!executable){disabled=true;cb();return;}
        }
        try{run(executable,['-t','EQCF','--',line],{timeout:300,maxBuffer:2048},(error)=>{if(error)disabled=true;cb();});}
        catch(_){disabled=true;cb();}
    };
    const pump=()=>{
        if(busy||!queue.length)return;
        if(disabled){queue=[];return;}
        busy=true;
        const line=queue.shift();
        send(line,()=>{busy=false;pump();});
    };
    return function report(phase,error,context){
        try{
            const urgent=phase==='SDK_BOOT_FAILED'||phase==='UNCAUGHT'||phase==='START_FATAL'||phase==='SDK_READY_REFUSED';
            if(!phases.has(phase)||count>=48||(!urgent&&count>=47))return;
            count++;
            const line='EQCF 0.0.51 pid='+identity+' seq='+count+' '+phase+errorFields(error)+(context?detail.appDetail(context):'')+(phase==='SDK_BOOT_START'?detail.preflightDetail():'');
            try{output(line);}catch(_){}
            if(urgent&&!terminalAttempted&&typeof deps.terminal==='function'){
                terminalAttempted=true;
                let critical=line;
                try{if(error){const d=tail.split(error);critical+=' terminalCodes='+(d.markers.join('+')||'OTHER')+' terminalPaths='+(d.pathTags.join('+')||'OTHER')+(d.file?' sourceFile='+d.file:'')+(d.interfaces.length?' someipFiles='+d.interfaces.join('+'):'');}}catch(_){}
                try{deps.terminal(critical);}catch(_){}
            }else if(!disabled){queue.push(line);pump();}
            if(phase==='SDK_START_REJECTED'&&error){
                const d=tail.split(error);
                const parts=['SDK_ERR_CHAIN codes='+(d.markers.join('+')||'OTHER')+' paths='+(d.pathTags.join('+')||'OTHER')+' tokens='+d.total+(d.file?' sourceFile='+d.file:'')+(d.interfaces.length?' someipFiles='+d.interfaces.join('+'):'')].concat(d.chunks.map((s,i)=>'SDK_ERR_PART '+(i+1)+'/'+d.chunks.length+' words='+s));
                for(const part of parts){if(count>=47)break;const l='EQCF 0.0.51 pid='+identity+' seq='+(++count)+' '+part;try{output(l);}catch(_){};if(!disabled){queue.push(l);pump();}}
            }
        }catch(_){}
    };
}
const report=makeReporter({
 access:p=>fs.accessSync(p,fs.constants.X_OK),
 run:(p,a,o,cb)=>{const child=cp.execFile(p,a,o,cb);if(child&&child.unref)child.unref();},
 output:s=>console.error(s),
 terminal:line=>{
   const p=['/usr/bin/logger','/bin/logger'].find(p=>{try{fs.accessSync(p,fs.constants.X_OK);return true;}catch(_){return false;}});
   if(p)cp.execFileSync(p,['-t','EQCF','--',line],{timeout:300,maxBuffer:2048,killSignal:'SIGKILL',stdio:'ignore'});
 },
 identity:process.pid
});
module.exports={report,makeReporter,errorFields};
