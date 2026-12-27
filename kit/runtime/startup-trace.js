'use strict';
// Small per-run breadcrumbs from this app ONLY. Independent of OAP/DLT, settings,
// screen visibility and RK hooks. No data directory creation, cwd fallback, raw
// exceptions/identifiers, or remote logging. First observation of each stage only.
const fs=require('fs'), path=require('path');
const STAGES=('JS_ENTERED SDK_LOADED SDK_UNAVAILABLE SDK_CONSTRUCTING SDK_CONSTRUCTED '+
    'SDK_START_REQUESTED SDK_START_SETTLED NATIVE_MODEL_READY TILE_INITIALIZED TILE_MAPPED TILE_READY INITIALIZED OPEN_ACCEPTED '+
    'START_FAILED ACK_DENIED ACK_UNKNOWN SHUTDOWN').split(' ');
const markers=[], seen=Object.create(null), t0=Date.now();
const data=path.resolve(__dirname,'..','..','..','data');
const file=path.join(data,'eq-startup-v1.json');
function mark(stage){
    if(STAGES.indexOf(stage)<0||seen[stage])return;
    seen[stage]=true;
    markers.push({stage:stage,ms:Math.max(0,Date.now()-t0)});
    // Deliberately skip this optional trace on platforms without O_NOFOLLOW.
    try{
        const c=fs.constants;
        if(!c||!c.O_NOFOLLOW||!fs.lstatSync(data).isDirectory())return;
        let fd;
        try{
            fd=fs.openSync(file,c.O_WRONLY|c.O_CREAT|c.O_NOFOLLOW|c.O_NONBLOCK,384);
            const st=fs.fstatSync(fd);
            if(!st.isFile()||st.nlink!==1)return;
            const body=Buffer.from(JSON.stringify({schema:1,startedAt:new Date(t0).toISOString(),
                steps:markers})+'\n','utf8');
            fs.writeFileSync(fd,body);fs.ftruncateSync(fd,body.length);
        }finally{if(fd!==undefined)fs.closeSync(fd);}
    }catch(_){/* read-only storage is not a startup error */}
}
module.exports={mark};
