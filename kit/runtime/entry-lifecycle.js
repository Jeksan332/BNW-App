'use strict';
// A single foreground intent and one in-flight request per operation. This module has no SDK, network,
// filesystem or audio privileges. A timeout only stops waiting: it cannot cancel an SDK operation.
const RETRY_MS=[180,520];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function kind(error){
 const text=String(error&&(error.message||error.code)||error)+' '+String(error&&error.code||'');
 if(/access|denied|forbidden|permission|unauthori[sz]ed|not.allowed|policy/i.test(text))return 'denied';
 if(/INVALID_UUID|INVALID_COMPONENT_?ID|NOT_READY|not.ready|BUSY|temporar(?:y|ily).unavailable|TRY_AGAIN|not.yet.available/i.test(text))return 'transient';
 return 'permanent';
}
function within(p,ms){return new Promise(resolve=>{let done=false;const finish=val=>{if(done)return;done=true;clearTimeout(t);resolve(val)};
 const t=setTimeout(()=>finish({timeout:true}),ms);Promise.resolve(p).then(v=>finish({ok:true,value:v}),error=>finish({error}));});}
function readyModel(r,name,gfx){try{return !!(r&&typeof r.getByName==='function'&&typeof r.on==='function'&&
 typeof r.mapEntryState==='function'&&typeof r.openEntryState==='function'&&r.getByName(name)&&
 (!gfx||r.getByName(gfx)||(r.getByName('KIT_HMI_ID8')&&['EQ_PAGE','EQ_BAND','EQ_MINUS','EQ_PLUS'].every(x=>r.getByName(x)))));}catch(_){return false;}}
class Entries {
 constructor(ids,log,limits){this.ids=ids;this.log=log;this.api=null;this.enabled=false;this.stopped=false;
  this.req=null;this.mapped=false;this.mapping=null;this.opening=null;this.worker=null;this.seq=0;
  this.ms=Object.assign({map:900,resources:350,open:1100,window:7500,coldWindow:25000,delays:RETRY_MS},limits||{});}
 attach(api){this.api=api;this.mapOnce();}
 enable(){
  if(!this.enabled){
   this.enabled=true;
   // A button press can start the process long before an SDK is ready for an
   // open. Never spend the entire interactive retry budget on cold startup.
   // Preserve the absolute cold cap and never revive an expired/cancelled tap.
   const job=this.req;
   if(job&&job.cold){job.expires=Math.min(job.expires,Date.now()+this.ms.window);job.cold=false;}
  }
  this.kick();
 }
 has(id){return typeof id==='string'&&this.ids.indexOf(id)>=0;}
 ask(id){if(this.stopped||!this.has(id))return false;
  if(this.api&&this.api.visible())return true;
  if(this.opening&&this.req&&this.valid(this.req))return true;
  if(this.req&&this.req.waitedMap&&this.mapping&&this.valid(this.req))return true;
  if(!this.req||this.req.id!==id||Date.now()>this.req.expires){this.req={id,token:++this.seq,cold:!this.enabled,expires:Date.now()+(this.enabled?this.ms.window:this.ms.coldWindow)};}
  this.kick();return true;}
 cancel(){this.req=null;++this.seq;}
 stop(){this.stopped=true;this.cancel();}
 valid(job){return !this.stopped&&this.req===job&&Date.now()<=job.expires;}
 // The public LAB has exactly one entry UUID. Map only that UUID; never redirect or claim another app's entry.
 mapOnce(){if(this.stopped||!this.api||!this.ids.length)return Promise.resolve({kind:'permanent'});
  if(this.mapBlock)return Promise.resolve(this.mapBlock);if(this.mapped)return Promise.resolve({ok:true});if(this.mapping)return this.mapping;
  const raw=Promise.resolve().then(()=>this.api.map(this.ids[0])).then(()=>{this.mapped=true;this.log.info('mapped entry -> MAIN');return {ok:true};},
   e=>({kind:kind(e),error:e}));
  this.mapping=raw;raw.then(result=>{if(this.mapping===raw)this.mapping=null;
   if(!result.ok){this.log.warn('entry map: '+result.kind);if(result.kind==='denied')this.mapBlock=result;}
   const waiting=this.req;if(waiting&&waiting.waitedMap){if(result.ok){setTimeout(()=>this.kick(),0);}
    else if(this.req===waiting){this.log.warn('late map rejected; tap to retry');this.req=null;}}
   else if(result.ok)this.kick();});return raw;}
 openOnce(job){if(this.opening)return this.opening;
  const raw=Promise.resolve().then(()=>{if(!this.valid(job)||this.api.visible())return {skip:true};
    return Promise.resolve(this.api.open(job.id)).then(()=>({ok:true}));}).then(x=>x,e=>({kind:kind(e),error:e}));
  this.opening=raw;raw.then(v=>{if(this.opening===raw)this.opening=null;
    // Do not synthesize visibility on a stale intent after Home or shutdown.
    if(v.ok&&this.valid(job)){this.api.accept();this.log.info('entry open accepted');if(this.req===job)this.req=null;}
    else if(!v.ok&&!v.skip)this.log.warn('entry open: '+v.kind);
  });return raw;}
 kick(){if(this.worker||!this.enabled||!this.api||!this.req||this.stopped)return;
  const job=this.req;if(!this.valid(job)){this.req=null;return;}
  this.worker=Promise.resolve().then(()=>this.run(job)).catch(e=>{this.log.warn('entry worker: '+String(e&&e.message||e));if(this.req===job)this.req=null;}).then(()=>{
   this.worker=null;if(this.req&&this.req!==job)this.kick();});}
 async run(job){
  for(let n=0;n<=this.ms.delays.length&&this.valid(job);n++){
   if(this.api.visible()){if(this.req===job)this.req=null;return;}
   const m=await within(this.mapOnce(),this.ms.map);
   if(!this.valid(job))return;
   if(m.timeout){this.log.warn('entry map pending; app initialization is independent');
    // The single map completion resumes any still-valid intent; add no per-tap continuation.
    job.waitedMap=true;return;}
   const mr=m.value||{};let r=mr;
   if(mr.ok){
    if(n===0&&this.api.resources){
     const u=await within(Promise.resolve().then(this.api.resources),this.ms.resources);
     if(u.error&&kind(u.error)==='denied'){this.log.warn('entry resource access denied');if(this.req===job)this.req=null;return;}
    }
    if(!this.valid(job))return;
    if(this.api.visible()){if(this.req===job)this.req=null;return;}
    const v=await within(this.openOnce(job),this.ms.open);
    if(!this.valid(job))return;
    if(v.timeout){this.log.warn('entry open pending; not sending a duplicate');
     // A delayed success still satisfies the original intent. A delayed explicit error frees a later manual tap.
     const op=this.opening;if(op)op.then(x=>{if(this.req===job&&!x.ok)this.req=null;});return;}
    r=v.value||{};if(r.ok||r.skip){if(this.req===job)this.req=null;return;}
   }
   if(r.kind!=='transient'||n===this.ms.delays.length){this.log.warn('entry stopped; no further automatic attempts');if(this.req===job)this.req=null;return;}
   await sleep(this.ms.delays[n]);
  }
 }
}
module.exports={Entries,within,readyModel,kind,sleep};
