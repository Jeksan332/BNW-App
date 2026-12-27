'use strict';
// SDK-shape contract based on the public working Store's _registerEntryPoints.
// This is NOT a native BMW MainApp or OEM SDK. It deliberately offers a strict
// tile lifecycle and delivers a real user tap only to an enabled own entry.
const fs=require('fs'),path=require('path'),assert=require('assert'),EE=require('events'),Module=require('module');
const root=path.resolve(process.argv[2]),mode=process.argv[3]||'strict';
const desc=JSON.parse(fs.readFileSync(path.join(root,'rhmiData/uiDescriptions/ID8/uiDescription.json')));
const uuid=JSON.parse(fs.readFileSync(path.join(root,'rhmiData/application.json'))).application.entryPoints[0].uuid;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let app,ownInit=0,ownMap=0,enabled=0,foreign=0,active=0,acked=0,opened=0,delivered=0,writes=0,order=[],resourceFiles=[],handle=0;
let refused=false;
class Ep{
 constructor(id){this.id=id;}
 getDescription(){return {uuid:this.id};}
 init(){
  if(this.id!==uuid){foreign++;return Promise.reject(Error('foreign entry'));}
  ownInit++;order.push('init');
  if(mode==='deny-init-ep')return Promise.reject(Error('PERMISSION_DENIED'));
  if(mode==='not-ready'&&ownInit===1)return Promise.reject(Error('NOT_READY'));
  this.ready=true;return Promise.resolve();
 }
 setAvailability(value){
  if(this.id!==uuid){foreign++;return Promise.reject(Error('foreign entry'));}
  assert(value==='ENABLED'&&this.ready&&ownMap>0,'must initialize and map before enabling');
  order.push('enable');
  if(mode==='deny-availability')return Promise.reject(Error('PERMISSION_DENIED'));
  enabled++;return Promise.resolve();
 }
}
class Comp extends EE{
 constructor(id,d){super();this.id=+id;this.name=d.name;this._uiDescription=d;}
 getId(){return this.id;} updateResources(){return Promise.resolve();}
 setValue(){return Promise.resolve();} setRowCount(){return Promise.resolve();} setProperty(){return Promise.resolve();}
 getStringBundle(){return {setStrings(){return Promise.resolve()}};}
}
class RHMI extends EE{
 constructor(){super();this.components={};for(const id in desc.containers){const d=desc.containers[id];this.components[d.name]=new Comp(id,d);for(const n in (d.components||{})){const x=d.components[n];this.components[x.name]=new Comp(n,x);}}}
 getByName(n){return this.components[n];}
 getResourceBundle(){return {createResourceHandles(xs){resourceFiles=resourceFiles.concat(xs);return Promise.resolve();},getResourceHandle(){return 'fixture-'+(++handle);},destroyResourceHandles(){return Promise.resolve();}};}
 mapEntryState(id,state){
  assert(id===uuid&&state.name==='MAIN');
  if(mode!=='legacy'&&!app.own.ready)return Promise.reject(Error('NOT_READY: tile entry not initialized'));
  ownMap++;order.push('map');return Promise.resolve();
 }
 openEntryState(id){
  assert(id===uuid&&acked===1&&active>=1&&(mode==='legacy'||enabled===1),'cannot open before assigned tile ready');
  opened++;order.push('open');this.components.MAIN.emit('visible',{visible:true});return Promise.resolve();
 }
 closeState(){return Promise.resolve();} openState(){return Promise.resolve();}
}
class OnlineApp extends EE{
 constructor(){super();app=this;this.startReason='CONFIG_STATE';this.own=new Ep(uuid);this.other=new Ep('unassigned-foreign');}
 async start(){this.rhmiApplication=new RHMI();this.emit('appStatusProxyReady');
  if(mode==='sdk-warning')this.emit('error',Error('simulated SDK warning'));
 }
 registerActive(){active++;return Promise.resolve();}
 initialized(){acked++;order.push('ack');return Promise.resolve();}
 getEntryPoints(){return mode==='missing-own'?[this.other]:mode==='duplicate-own'?[this.own,new Ep(uuid),this.other]:[this.other,this.own];}
 getVisibilityData(){return {reason:this.startReason};}
 getLastExecutedEntryPointUuid(){return null;}
 registerHmiVisible(){return Promise.resolve();}
 unregisterHmiVisible(){return Promise.resolve();}
}
if(mode==='legacy')OnlineApp.prototype.getEntryPoints=undefined;
const old=Module._load;
Module._load=function(x){if(x==='oap-sdk')return {OnlineApp,logging:{getSDKLogger(){return {info(){},debug(){},warn(){},error(){}}}}};
 if(x==='someip')return {buildProxy(){return Promise.resolve({init(){return Promise.resolve()},subscribe(){return Promise.resolve()},callMethod(m){
   if(m==='setMainSinkSoundProperty')writes++;
   return Promise.resolve(m==='getListMainSinks'?{amError:0,listMainSinks:[]}:{amError:0,listSoundProperties:[]});
 }})}};
 return old.apply(this,arguments);};
process.env.MGU_RENDERER='software';
function summary(){return {mode,version:JSON.parse(fs.readFileSync(path.join(root,'package.json'))).version,ownInit,ownMap,enabled,foreign,active,acked,delivered,opened,writes,order,rendered:resourceFiles.filter(f=>fs.existsSync(f)).length};}
async function tap(){
 if(mode==='legacy'||enabled===1){delivered++;app.emit('entryPointExecute',uuid,'ENTRY_POINT','user tap');}
}
(async()=>{
 require(root); // package.json.main, not a bypass of the app runtime
 await sleep(1750);
 assert(opened===0,'background startup may not open tile');
 if(mode==='background') {
  assert(enabled===1&&acked===1,'available without opening');
 }else{
  await tap();await sleep(600);await tap();await sleep(650); // user manually retries
 }
 assert(foreign===0&&writes===0,'foreign entry or audio changed');
 let deny=['deny-init-ep','deny-availability','missing-own','duplicate-own'].includes(mode);
 if(deny){assert(enabled===0&&opened===0&&acked===0,'must respect denial/unknown assigned tile');}
 else if(mode==='background')assert(opened===0&&delivered===0);
 else {assert(delivered===2&&opened===1,'launcher never delivered tap or screen did not open once');assert(acked===1,'must acknowledge once');}
 if(mode==='deny-init-ep')assert(ownInit===1,'explicit denial retried');
 if(mode==='deny-availability')assert(ownInit===1&&ownMap===1,'explicit denial retried');
 if(mode==='not-ready')assert(ownInit===2&&enabled===1,'temporary error must retry bounded');
 if(mode!=='legacy'&&!deny)assert(order.indexOf('init')<order.indexOf('map')&&order.indexOf('map')<order.indexOf('enable')&&order.indexOf('enable')<order.indexOf('ack'),'same order as Store');
 const render=resourceFiles.filter(x=>fs.existsSync(x)).pop();
 if(process.env.RENDER_OUTPUT&&opened===1){
  assert(render,'no frame emitted through real app PNG resource code');
  fs.writeFileSync(process.env.RENDER_OUTPUT,fs.readFileSync(render));
 }
 console.log('PASS '+JSON.stringify(summary()));process.exit(0);
})().catch(e=>{console.error('FAIL '+JSON.stringify(summary())+' '+e.message);process.exit(1);});
