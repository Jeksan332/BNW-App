'use strict';
// Execute shipped mgu.js with an isolated SDK-shaped fixture, NOT a BMW SDK
// or HMI. The fixture models the minimum manifest and lifecycle contract
// confirmed by upstream ID8 incident #152, and fails closed if absent.
const fs=require('fs'), path=require('path'), assert=require('assert').strict, EventEmitter=require('events'), Module=require('module');
const root=path.resolve(process.argv[2]), family=process.argv[3]||'ID8', scenario=process.argv[4]||'strict';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
const desc=JSON.parse(fs.readFileSync(path.join(root,'rhmiData/uiDescriptions',family,'uiDescription.json')));
const uuid=JSON.parse(fs.readFileSync(path.join(root,'rhmiData/application.json'))).application.entryPoints[0].uuid;
const required=family==='ID8'?[
 'de.bmw.infotainment.hmi.remote2.RemoteHmi2',
 'de.bmw.infotainment.hmi.resourcemanagement2.ResourceManager2',
 'de.bmw.infotainment.hmi.usecasemanagement.UseCaseContext',
 'de.bmw.infotainment.telematic.oap.PrivateEntryPoint2'
]:['de.bmw.infotainment.hmi.remote.RemoteHmi','de.bmw.infotainment.hmi.resourcemanagement.ResourceManager','de.bmw.infotainment.telematic.oap.PrivateEntryPoint'];
const activeService='de.bmw.infotainment.telematic.oap.AppStatus';
let instance, initialized=0, active=0, opened=0, mapped=0, appStarted=0;
const calls=[];
class Component extends EventEmitter {
 constructor(id,d){super();this.id=+id;this._uiDescription=d;this.name=d.name;}
 getId(){return this.id;}
 updateResources(){return Promise.resolve();}
 setValue(){return Promise.resolve();}
 setProperty(){return Promise.resolve();}
 setRowCount(){return Promise.resolve();}
 getStringBundle(){return {setStrings(){return Promise.resolve()}};}
 getResourceBundle(){return {createResourceHandles(){return Promise.resolve()},getResourceHandle(){return 'fixture'},destroyResourceHandles(){return Promise.resolve()}};}
}
class RHMI extends EventEmitter {
 constructor(){super();this.components={};for(const [id,d] of Object.entries(desc.containers)){this.components[d.name]=new Component(id,d);for(const [cid,c] of Object.entries(d.components||{}))this.components[c.name]=new Component(cid,c);}}
 getByName(name){return this.components[name];}
 mapEntryState(id,state){assert.equal(id,uuid);assert.equal(state.name,'MAIN');mapped++;return Promise.resolve();}
 openEntryState(id){assert.equal(id,uuid);assert(active>0);assert(initialized>0);opened++;return Promise.resolve();}
 openState(){return Promise.resolve();}closeState(){return Promise.resolve();}
}
class OnlineApp extends EventEmitter {
 constructor(){super();instance=this;this.startReason='CONFIG_STATE';}
 async start(){
  if(scenario==='strict')for(const i of required)if(!manifest.proxies[i])throw Error('Missing SDK platform interface: '+i);
  if(scenario==='strict'&&!manifest.services[activeService])throw Error('Missing app-local status service');
  this.rhmiApplication=new RHMI();this.emit('appStatusProxyReady');
  await Promise.resolve();
 }
 registerActive(){active++;calls.push('ACTIVE');return Promise.resolve();}
 initialized(){if(!active)throw Error('ACTIVE never registered before initialized');initialized++;calls.push('INITIALIZED');return Promise.resolve();}
 registerHmiVisible(){return Promise.resolve();}unregisterHmiVisible(){return Promise.resolve();}
 getVisibilityData(){return {reason:'CONFIG_STATE'};}
 getLastExecutedEntryPointUuid(){return uuid;}
}
const oldLoad=Module._load;
Module._load=function(id,p,isMain){if(id==='oap-sdk')return {OnlineApp,logging:{getSDKLogger(){return {info(){},warn(){},error(){},debug(){}}}}};if(id==='someip')throw Error('No car interface on host fixture');return oldLoad.call(this,id,p,isMain);};
const runtime=require(path.join(root,'javascript/kit/mgu.js'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const result=await runtime.run({start(){appStarted++;}});
 assert(result,'runtime did not initialize');
 assert(active>0,'must register ACTIVE even on CONFIG_STATE without tile tap');
 assert.equal(initialized,1);assert.equal(appStarted,1);assert.equal(opened,0,'no automatic foreground open');assert(mapped>0);
 instance.emit('entryPointExecute','foreign','ENTRY_POINT','foreign');await wait(80);assert.equal(opened,0);
 instance.emit('entryPointExecute',uuid,'ENTRY_POINT','own');for(let i=0;i<30&&opened===0;i++)await wait(20);
 assert.equal(opened,1);console.log('PASS '+family+' manifest + actual runtime ACTIVE, initialized, own tile; no automatic open');
 process.exit(0);
})().catch(e=>{console.error('FAIL '+family+': '+e.message);process.exit(1)});
