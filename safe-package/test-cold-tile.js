'use strict';
// An OAP-shaped host contract, NO BMW SDK/emulated head unit. Run in an isolated
// temporary working directory. Load the published package's own declared main,
// not a rewritten app or just mgu.run(); substitute only unavailable interfaces.
const assert=require('assert'), fs=require('fs'), path=require('path'), Module=require('module'), EE=require('events');
const target=path.resolve(process.argv[2]||''), family=process.argv[3]||'ID8', scenario=process.argv[4]||'delayed-active';
const pkg=JSON.parse(fs.readFileSync(path.join(target,'package.json'),'utf8'));
const model=JSON.parse(fs.readFileSync(path.join(target,'rhmiData/uiDescriptions',family,'uiDescription.json'),'utf8'));
const uuid=JSON.parse(fs.readFileSync(path.join(target,'rhmiData/application.json'),'utf8')).application.entryPoints[0].uuid;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const expect=(v,msg)=>assert.ok(v,msg);
let instance,active=false,activeCalls=0,initAttempts=0,initialized=0,opened=0,openedTooSoon=false,mapped=0,nativeTitles=new Set(),edits=0;
const log={info(){},debug(){},warn(){},error(){}};
if(scenario==='frozen-logger')Object.freeze(log);
class Component extends EE {
 constructor(id,d){super();this.id=+id;this.name=d.name;this._uiDescription=d;}
 getId(){return this.id;} updateResources(){return Promise.resolve();}
 setValue(){if(this.name==='EQ_PAGE'||this.name==='EQ_BAND')nativeTitles.add(this.name);return Promise.resolve();}
 setRowCount(){return Promise.resolve();} setProperty(){return Promise.resolve();}
 getStringBundle(){return {setStrings(){return Promise.resolve()}};}
}
class RHMI extends EE {
 constructor(){super();this.parts={};for(const id in model.containers){const d=model.containers[id];this.parts[d.name]=new Component(id,d);for(const n in (d.components||{})){const x=d.components[n];this.parts[x.name]=new Component(n,x);}}}
 getByName(n){return this.parts[n];}
 getResourceBundle(){return {createResourceHandles(){return Promise.resolve();},getResourceHandle(){return 'test';},destroyResourceHandles(){return Promise.resolve();}};}
 mapEntryState(id,state){expect(id===uuid&&state.name==='MAIN','foreign mapping');mapped++;return Promise.resolve();}
 openEntryState(id){expect(id===uuid,'foreign open');if(!active||!initialized)openedTooSoon=true;opened++;this.parts.MAIN.emit('visible',{visible:true});return Promise.resolve();}
 closeState(){return Promise.resolve();}openState(){return Promise.resolve();}
}
class OnlineApp extends EE{
 constructor(){super();instance=this;this.startReason='CONFIG_STATE';}
 async start(){this.emit('appStatusProxyReady');this.emit('entryPointExecute','foreign','ENTRY_POINT','unrelated');
  if(['slow-cold','expired-cold','cold-cancel','cold-background'].indexOf(scenario)>=0){
   if(scenario!=='cold-background')this.emit('entryPointExecute',uuid,'ENTRY_POINT','owner tile');
   await sleep(scenario==='expired-cold'?25200:8350);
  }
  this.rhmiApplication=new RHMI();
 }
 registerActive(){activeCalls++;if(scenario==='deny-active')return Promise.reject(Error('PERMISSION_DENIED'));
  if(scenario==='retry-active'&&activeCalls===1)return Promise.reject(Error('NOT_READY'));
  return sleep(scenario==='delayed-active'?550:0).then(()=>{active=true;});}
 initialized(){initAttempts++;if(scenario==='deny-init')return Promise.reject(Error('PERMISSION_DENIED'));
  if(scenario==='retry-init'&&initAttempts===1)return Promise.reject(Error('NOT_READY'));
  if(!active)return Promise.reject(Error('NOT_READY: ACTIVE acknowledgement pending'));
  initialized++;return Promise.resolve();}
 getLastExecutedEntryPointUuid(){return null;}getVisibilityData(){return {reason:this.startReason};}
 registerHmiVisible(){return Promise.resolve();}unregisterHmiVisible(){return Promise.resolve();}
}
const base=Module._load;
Module._load=function(id){if(id==='oap-sdk')return {OnlineApp,logging:{getSDKLogger(){return log;}}};
 if(id==='someip')return {buildProxy(){return Promise.resolve({init(){return Promise.resolve()},subscribe(){return Promise.resolve()},callMethod(m){
  if(m==='setMainSinkSoundProperty')edits++;
  return Promise.resolve(m==='getListMainSinks'?{amError:0,listMainSinks:[]}:{amError:0,listSoundProperties:[]});
 }});}};
 return base.apply(this,arguments);};
process.env.MGU_RENDERER='software';
function summary(){return {family,scenario,node:process.version,activeCalls,initialized,initAttempts,mapped,opened,openedTooSoon,nativeTitles:nativeTitles.size,edits};}
(async()=>{
 require(target); // actual Node package resolution via package.json.main
 await sleep(60);
 if(scenario==='cold-cancel'){// Shutdown before SDK readiness; the process owns its normal graceful exit.
   expect(instance,'no SDK instance');instance.emit('shutdown');
   process.once('exit',()=>{expect(opened===0&&!openedTooSoon&&edits===0,'cancelled cold launch');console.log(JSON.stringify(summary()));});return;
 }
 if(scenario==='slow-cold'||scenario==='cold-background'||scenario==='expired-cold') {
  await sleep(scenario==='expired-cold'?26200:9200);
 }else{
  expect(instance,'SDK instance not constructed');await sleep(450);
  instance.emit('entryPointExecute',uuid,'ENTRY_POINT','owner tile');await sleep(1400);
  if(scenario==='retry-init'||scenario==='deny-init'||scenario==='deny-active'){instance.emit('entryPointExecute',uuid,'ENTRY_POINT','retry');await sleep(1200);}
 }
 const negative=['cold-background','deny-init','deny-active','expired-cold'].indexOf(scenario)>=0;
 expect(opened===(negative?0:1),'expected '+(negative?'0':'1')+' screen opens, got '+opened);
 expect(!openedTooSoon,'opened before ACTIVE/INITIALIZED');expect(edits===0,'audio changed at launch');
 if(!negative){expect(initialized===1&&mapped>0,'should map and acknowledge once');expect(nativeTitles.size===2,'native EQ controls never received labels');}
 if(scenario==='deny-active')expect(activeCalls===1&&initAttempts===0,'no retry after explicit ACTIVE denial');
 if(scenario==='retry-active')expect(activeCalls===2,'known transient ACTIVE should recover');
 if(scenario==='deny-init')expect(initAttempts===1,'must not retry an explicit denial');
 console.log('PASS '+JSON.stringify(summary()));process.exit(0);
})().catch(err=>{console.error('FAIL '+JSON.stringify(summary())+' '+err.message);process.exit(1);});
