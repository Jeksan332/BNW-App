'use strict';
// Own implementation. Provider must be a licensed/local source; no HTTP or SDK here.
// Lazy instance for the foreground Lyrics page; does not alter startup, rights or motion source.
const Sync=require('./sync');
function create(o){
 if(!o||typeof o.lookup!=='function'||typeof o.clock!=='function'||typeof o.metadataRead!=='function'||typeof o.stateRead!=='function')throw Error('trusted provider required');
 const sync=Sync.create(o),clock=o.clock,notify=typeof o.onChange==='function'?o.onChange:()=>{};
 let token=0,active=false,closed=false,current=null,pending=null,status='idle',last=-1,viewState={};
 function change(s){if(status===s)return;status=s;try{notify(s);}catch(_){}}
 function abandon(){
  token++;
  if(pending&&typeof pending.cancel==='function'){try{pending.cancel();}catch(_){}}
  pending=null;current=null;sync.revoke();
 }
 function observation(){
  const now=clock();
  if(!Number.isFinite(now)||now<0||now<last)return null;
  last=now;
  const m=o.metadataRead(now),s=o.stateRead(now);
  if(!m||!s||m.source!=='native-home-metadata'||s.verified!==true||s.session!==o.session||
      s.connected!==true||s.stationary!==true||s.playing!==true||s.seeking!==false||
      s.trackGeneration!==m.trackGeneration||!Number.isSafeInteger(m.trackGeneration)||m.trackGeneration<1||
      typeof m.title!=='string'||!m.title||m.title.length>100||typeof m.artist!=='string'||!m.artist||m.artist.length>100||
      !Number.isFinite(m.at)||now<m.at||now-m.at>4000||
      !Number.isFinite(m.positionAt)||now<m.positionAt||now-m.positionAt>500||
      !Number.isFinite(s.at)||now<s.at||now-s.at>500||
      !Number.isFinite(s.since)||s.since<0||s.since>s.at||m.positionAt<s.since||
      !Number.isFinite(m.positionMs)||!Number.isFinite(m.durationMs)||m.positionMs<0||m.durationMs<=m.positionMs||m.durationMs>86400000)return null;
  return {now,key:JSON.stringify([o.session,m.trackGeneration,m.title,m.artist,m.durationMs]),title:m.title,artist:m.artist,trackGeneration:m.trackGeneration,durationMs:m.durationMs};
 }
 function safeObservation(){try{return observation();}catch(_){return null;}}
 function tick(){
  if(!active||closed)return;
  const obs=safeObservation();
  if(!obs){abandon();change('waiting');return;}
  if(current&&current.key===obs.key){
    if(pending&&obs.now-pending.start>8000){abandon();current=obs;change('timeout');}
    return;
  }
  abandon();current=obs;const id=token;
  let handle;
  try {
   // The trusted host must select the exact recording and validate display rights.
   // No track sent externally until the host's provider authorizes it.
   handle=o.lookup({title:obs.title,artist:obs.artist,durationMs:obs.durationMs,trackGeneration:obs.trackGeneration,session:o.session});
   if(!handle||!handle.promise||typeof handle.promise.then!=='function')throw Error('invalid provider');
   pending={start:obs.now,cancel:typeof handle.cancel==='function'?()=>handle.cancel():null};
   change('loading');
  }catch(_){pending=null;change('unavailable');return;}
  Promise.resolve(handle.promise).then(result=>{
   if(closed||!active||id!==token||!current||current.key!==obs.key)return;
   const fresh=safeObservation();
   if(!fresh||fresh.key!==obs.key||fresh.now-obs.now>8000){abandon();change('waiting');return;}
   pending=null;
   if(!result||result.licensed!==true||result.recordingVerified!==true||
       result.title!==obs.title||result.artist!==obs.artist||result.durationMs!==obs.durationMs||
       result.trackGeneration!==obs.trackGeneration||result.session!==o.session||
       !['user-provided','authorized'].includes(result.origin)||
       !sync.bind({licensed:true,origin:result.origin,title:obs.title,artist:obs.artist,trackGeneration:obs.trackGeneration,session:o.session},result.lrc)){
     sync.revoke();change('unavailable');return;
   }
   change('ready');
  },()=>{if(id===token&&!closed&&active){pending=null;sync.revoke();change('unavailable');}});
 }
 function show(){if(closed)return;active=true;tick();}
 function hide(){active=false;abandon();change('idle');}
 function close(){hide();closed=true;sync.close();}
 function revoke(){active=false;abandon();change('waiting');}
 function mLyricsRead(){if(!active||closed)return null;tick();return status==='ready'?sync.mLyricsRead():null;}
 // Expose an app-owned state interface to the unchanged .53 renderer, not to the startup chain.
 viewState={mLyricsRead,mLyricsNow:clock};
 return {show,hide,tick,close,revoke,viewState,status:()=>status};
}
module.exports={create};
