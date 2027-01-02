'use strict';
// Private model for .53 m-lyrics/view. No SDK, transport, network, filesystem,
// timer, vehicle write, module discovery or automatic install/binding.
const SRC='native-home-metadata', AGE=500, META_AGE=4000, DAY=86400000;
const GAP='\u00a0'; // layout only: .53 emphasizes the cell at index 1
const bad=/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/;
const num=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const key=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&s.trim()===s&&!bad.test(s);
const ago=(n,t,ttl)=>num(t)&&n>=t&&n-t<=ttl;
function parseLrc(raw,title,artist){
 if(typeof raw!=='string'||raw.length===0||raw.length>65536)throw Error('LRC size');
 if(raw.charAt(0)==='\ufeff')raw=raw.slice(1);
 const rows=raw.split('\n'),out=[],seen=Object.create(null);
 if(rows.length>1024)throw Error('LRC row count');
 for(let line of rows){
  if(line.slice(-1)==='\r')line=line.slice(0,-1);
  if(!line)continue;
  if(line.length>200||bad.test(line))throw Error('LRC row');
  const h=/^\[(ti|ar):([^\]]*)\]$/.exec(line);
  if(h){if(seen[h[1]]||h[2].trim()!==(h[1]==='ti'?title:artist))throw Error('LRC identity'); seen[h[1]]=true;continue;}
  const t=/^\[(\d{1,4}):([0-5]\d)(?:[.:](\d{1,3}))?\]([^\[\]<>]*)$/.exec(line);
  if(!t)throw Error('unsupported LRC');
  const ms=(+t[1]*60 + +t[2])*1000+(t[3]?+(t[3]+'00').slice(0,3):0);
  const words=t[4].trim();
  if(ms>=DAY||out.length>=512||words.length>120||(out.length&&ms<=out[out.length-1].ms))throw Error('invalid cue');
  out.push({ms,words}); // empty cue explicitly clears the display until next cue
 }
 if(!out.some(c=>c.words.length>0))throw Error('no cues');
 return out;
}
function create(o){
 if(!o||!key(o.session,100)||typeof o.clock!=='function'||typeof o.metadataRead!=='function'||typeof o.stateRead!=='function')throw Error('providers and session required');
 const session=o.session,clock=o.clock,metadataRead=o.metadataRead,stateRead=o.stateRead;
 let doc=null,closed=false,last=-1,blockedAt=-1,prev=null,transition=-1;
 function revoke(){doc=null;prev=null;blockedAt=-1;transition=-1;}
 function bind(g,lrc){
  revoke(); // an invalid replacement must not leave the previous text live
  if(closed||!g||g.licensed!==true||!['user-provided','authorized'].includes(g.origin)||g.session!==session||
     !key(g.title,100)||!key(g.artist,100)||!Number.isSafeInteger(g.trackGeneration)||g.trackGeneration<1)return false;
  try{
   const cues=parseLrc(lrc,g.title,g.artist);
   doc={title:g.title,artist:g.artist,g:g.trackGeneration,id:JSON.stringify([session,g.title,g.artist,g.trackGeneration]),cues};
   return true;
  }catch(_){return false;}
 }
 function barrier(n){if(num(n))blockedAt=Math.max(blockedAt,n);prev=null;return null;}
 function read(){
  if(!doc||closed)return null;
  let now;
  try{
   now=clock();
   if(!num(now)||now<last)return barrier(last);
   last=now;
   const d=doc,m=metadataRead(now),s=stateRead(now);
   if(s&&(s.session!==session||s.connected===false)){revoke();return null;}
   if(!m||m.source!==SRC||!s||s.verified!==true||s.connected!==true)return barrier(now);
   if(m.title!==d.title||m.artist!==d.artist||m.trackGeneration!==d.g){revoke();return null;}
   if(s.trackGeneration!==d.g||s.playing!==true||s.stationary!==true||s.seeking!==false||
      !ago(now,s.at,AGE)||!num(s.since)||s.since>s.at||s.since<transition)return barrier(now);
   if(s.since>transition){prev=null;transition=s.since;}
   if(!ago(now,m.at,META_AGE)||!ago(now,m.positionAt,AGE)||m.positionAt<s.since||m.positionAt<=blockedAt||
      !num(m.positionMs)||!num(m.durationMs)||m.durationMs===0||m.durationMs>DAY||m.positionMs>=m.durationMs)return null;
   // Be conservative on a discontinuity even when a provider missed a seek.
   if(prev&&(m.positionAt<prev.at||m.durationMs!==prev.total||
       (m.positionAt===prev.at&&m.positionMs!==prev.ms)||
       m.positionMs<prev.ms||Math.abs((m.positionMs-prev.ms)-(m.positionAt-prev.at))>1100))return barrier(now);
   prev={at:m.positionAt,ms:m.positionMs,total:m.durationMs};
   // Use measured position only. Never free-run a clock through a pause or seek.
   const cues=d.cues,p=m.positionMs;
   let lo=0,hi=cues.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(cues[mid].ms<=p)lo=mid+1;else hi=mid;}
   const i=lo-1;
   if(i<0||!cues[i].words)return null;
   const lines=[i>0&&cues[i-1].words?cues[i-1].words:GAP,cues[i].words];
   if(i+1<cues.length&&cues[i+1].words&&cues[i+1].ms<m.durationMs)lines.push(cues[i+1].words);
   return {title:d.title,artist:d.artist,trackId:d.id,currentTrackId:JSON.stringify([session,m.title,m.artist,m.trackGeneration]),at:Math.min(s.at,m.positionAt),
           licensed:true,sourceVerified:true,stationary:true,lines:lines};
  }catch(_){return barrier(num(now)?now:last);}
 }
 function close(){closed=true;revoke();}
 return {bind,revoke,close,mLyricsRead:read,mLyricsNow:clock};
}
module.exports={create};
