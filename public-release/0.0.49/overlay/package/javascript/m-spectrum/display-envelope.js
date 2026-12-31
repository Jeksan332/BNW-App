'use strict';
// Visual-only envelope. No acquisition, timers, transport or mutation of raw FFT frames.
// A future provider supplies a monotonic millisecond clock in the same domain as frame.at.
// Attack is immediate. A fall is limited to 180 dB per second (72 dB in 400ms).
const COUNT=24,TTL=350,DROP=0.18;
function valid(frame,now){
  if(!(frame&&Number.isFinite(now)&&Number.isFinite(frame.at)&&now>=frame.at&&now-frame.at<=TTL&&
    Array.isArray(frame.db)&&frame.db.length===COUNT))return false;
  for(let i=0;i<COUNT;i++){const v=frame.db[i];if(!Number.isFinite(v)||v<-72||v>0)return false;}
  return true;
}
function create(){
  let level=null,target=null,lastAt=null,lastNow=null,blockedAt=null;
  // Invalidate all display state. Keep time high-water marks: an old frame must not
  // reappear after an absent/invalid frame, a clock rollback or a stopped widget.
  function clear(){level=null;target=null;if(lastAt!==null)blockedAt=lastAt;}
  function advance(ms){
    if(ms<=0)return;const drop=ms*DROP;
    for(let i=0;i<COUNT;i++)level[i]=Math.max(target[i],level[i]-drop);
  }
  function update(frame,now){
    if(!Number.isFinite(now)||(lastNow!==null&&now<lastNow)){clear();return null;}
    const oldNow=lastNow;lastNow=now;
    if(!valid(frame,now)||(blockedAt!==null&&frame.at<=blockedAt)||(lastAt!==null&&frame.at<lastAt)){clear();return null;}
    const at=frame.at;
    // A changed snapshot at an already seen timestamp is ambiguous, not a new sample.
    if(level&&at===lastAt&&frame.db.some((v,i)=>v!==target[i])){clear();return null;}
    if(!level||oldNow===null||now-oldNow>TTL){level=frame.db.slice();target=frame.db.slice();lastAt=at;}
    else if(at>lastAt){
      // A late sample is not applied retroactively to time we have already rendered.
      const transition=Math.max(oldNow,Math.min(now,at));
      advance(transition-oldNow);
      target=frame.db.slice();
      for(let i=0;i<COUNT;i++)if(target[i]>level[i])level[i]=target[i];
      lastAt=at;advance(now-transition);
    }else advance(now-oldNow);
    // Retain original source timestamp and return owned levels, never synthetic PCM.
    return {at:lastAt,db:level.slice()};
  }
  return {update,clear};
}
module.exports={create,valid,COUNT,TTL,DROP};
