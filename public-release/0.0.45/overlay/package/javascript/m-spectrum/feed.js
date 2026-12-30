'use strict';
// Host-independent adapter. A future authorized PCM provider owns a session; no system capture.
const A=require('./analyzer');
function open(clock){
  if(typeof clock!=='function')throw new Error('need monotonic millisecond clock');
  const a=A.create();let closed=false;
  return {push:(data,hz,ch)=>!closed&&a.push(data,hz,ch,clock()), read:()=>closed?null:a.read(clock()),
    reset:()=>a.reset(),close:()=>{closed=true;a.reset();}};
}
module.exports={open};
