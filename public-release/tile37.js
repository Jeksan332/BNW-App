'use strict';
// Compares a *local model* of the public interface; no BMW SDK, network or vehicle.
const A=require('assert'),EE=require('events'),fs=require('fs'),p=require('path'),Mod=require('module');
const root=p.resolve(process.argv[2]),mode=process.argv[3]||'tap';
const appJson=JSON.parse(fs.readFileSync(p.join(root,'rhmiData/application.json'))).application;
const uuid=appJson.entryPoints[0].uuid,version=JSON.parse(fs.readFileSync(p.join(root,'package.json'))).version;
const desc=JSON.parse(fs.readFileSync(p.join(root,'rhmiData/uiDescriptions/'+(process.env.EQ_HMI||'ID8')+'/uiDescription.json')));
let app,acks=0,active=false,map=0,open=0,foreign=0,ws=0,frame=0,trace=[],issue='',rf=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
class C extends EE {
 constructor(id,d){super();this.id=+id;this.name=d.name;this._uiDescription=d;}
 getId(){return this.id;} updateResources(){return Promise.resolve();} setValue(){return Promise.resolve();}
 setRowCount(){return Promise.resolve();}setProperty(){return Promise.resolve();}
 getStringBundle(){return {setStrings(){return Promise.resolve();}};}
}
class H extends EE {
 constructor(){super();this.c={};Object.keys(desc.containers).forEach(id=>{const d=desc.containers[id];this.c[d.name]=new C(id,d);Object.keys(d.components||{}).forEach(cid=>{const k=d.components[cid];this.c[k.name]=new C(cid,k);});});}
 getByName(n){return this.c[n];}
 getResourceBundle(){return {createResourceHandles(xs){xs.forEach(x=>{if(fs.existsSync(x)&&fs.readFileSync(x).slice(0,8).toString('hex')==='89504e470d0a1a0a'){frame++;rf.push(x);}});return Promise.resolve();},getResourceHandle(){return 'qa-test-bitmap';},destroyResourceHandles(){return Promise.resolve();}};}
 mapEntryState(id,state){if(id!==uuid){foreign++;return Promise.reject(Error('PERMISSION_DENIED'));}A(state&&state.name==='MAIN');trace.push('map');if(mode==='map-denied')return Promise.reject(Error('PERMISSION_DENIED'));map++;return Promise.resolve();}
 openEntryState(id){if(id!==uuid){foreign++;return Promise.reject(Error('PERMISSION_DENIED'));}trace.push('open-request');if(mode==='open-permission-denied')return Promise.reject(Error('PERMISSION_DENIED'));if(['open-invalid-once','open-invalid-hide'].includes(mode)&&trace.filter(x=>x==='open-request').length===1){if(mode==='open-invalid-hide')setTimeout(()=>app.emit('changeVisibility',{visible:false,reason:'OTHER_APP'}),50);return Promise.reject(Error('INVALID_UUID'));}if(!active||!acks||!map)return Promise.reject(Error('NOT_READY'));open++;this.c.MAIN.emit('visible',{visible:true});return Promise.resolve();}
 closeState(){return Promise.resolve();}openState(){return Promise.resolve();}
}
class O extends EE {
 constructor(){super();app=this;trace.push('construct');this.startReason=['cold-foreground','cold-late-active','cold-late-hide','cold-late-denied','cold-initial-hidden','cold-initial-unknown','cold-double-hidden','cold-sourced-hide','cold-initial-then-hide','cold-visible-then-hide','sdk-event-pending','sdk-double-event','own-entry','own-entry-denied','own-entry-foreign','open-invalid-once','open-invalid-hide','open-permission-denied'].includes(mode)?'ENTRY_POINT':'CONFIG_STATE';}
 start(){trace.push('start');if(mode==='cold-late-hide')setTimeout(()=>this.emit('changeVisibility',{visible:false}),100);this.emit('appStatusProxyReady');
 if (['cold-initial-hidden','cold-double-hidden','cold-initial-then-hide'].includes(mode)) this.emit('changeVisibility',{visible:false});
 if(mode==='cold-initial-unknown')this.emit('changeVisibility',{visible:false,reason:'UNKNOWN'});
 if(mode==='cold-sourced-hide')this.emit('changeVisibility',{visible:false,sourceUuid:'other'});
 if(mode==='cold-double-hidden')this.emit('changeVisibility',{visible:false});
 if(mode==='cold-visible-then-hide'){this.emit('changeVisibility',{visible:true});this.emit('changeVisibility',{visible:false});}
 if(mode==='cold-initial-then-hide')setTimeout(()=>this.emit('changeVisibility',{visible:false}),100);
 if(mode==='cold-background-tap')this.emit('entryPointExecute',uuid,'ENTRY_POINT','tap');if(mode==='sdk-config-no-rhmi'){setTimeout(()=>this.emit('initialized'),20);return new Promise(()=>{});}
 if(mode==='sdk-event-pending'||mode==='sdk-double-event'){setTimeout(()=>{this.rhmiApplication=new H();this.emit('initialized');if(mode==='sdk-double-event')this.emit('initialized');},20);return new Promise(()=>{});}
 return wait(20).then(()=>{this.rhmiApplication=new H();});}
 registerActive(){if(mode==='active-denied'||mode==='cold-late-denied')return wait(350).then(()=>{throw Error('PERMISSION_DENIED')});if(mode==='cold-late-active'||mode==='cold-late-hide'||mode==='cold-initial-then-hide')return wait(350).then(()=>{active=true;});active=true;return Promise.resolve();}
 initialized(){trace.push('ack-request');if(mode==='init-denied')return Promise.reject(Error('PERMISSION_DENIED'));acks++;return Promise.resolve();}
 getLastExecutedEntryPointUuid(){return this.startReason==='ENTRY_POINT'?uuid:null;}
 getVisibilityData(){return {reason:this.startReason};}
 registerHmiVisible(){return Promise.resolve();}unregisterHmiVisible(){return Promise.resolve();}
}
if(mode==='empty-discovery')O.prototype.getEntryPoints=function(){return [];};
if(['own-entry','own-entry-denied','own-entry-foreign'].includes(mode)) O.prototype.getEntryPoints=function(){return [{getDescription:()=>({uuid:mode==='own-entry-foreign'?'foreign':uuid}),init(){trace.push('own-init');return mode==='own-entry-denied'?Promise.reject(Error('PERMISSION_DENIED')):Promise.resolve();},setAvailability(v){A(v==='ENABLED');trace.push('own-enabled');return Promise.resolve();}}];};
const log={info(){},debug(){},warn(){},error(){}};
if(mode==='frozen-log')Object.freeze(log);
global.__eqSdkFixture={OnlineApp:O,logging:{getSDKLogger(){return log;}}};
let journal=[];
const load=Mod._load;Mod._load=function(x){
 if(x==='child_process')return {execFile(file,args,opts,cb){A(['/usr/bin/logger','/bin/logger'].includes(file));A(args[0]==='-t'&&args[1]==='EQCF'&&args[2]==='--');A(args[3].startsWith('EQCF 0.0.37 pid='));journal.push(args[3]);setImmediate(()=>cb(null));return {unref(){}};}};

 // use generated SDK module
 if(x==='someip')return {buildProxy(){return Promise.resolve({init(){return Promise.resolve();},subscribe(){return Promise.resolve();},callMethod(n){if(n==='setMainSinkSoundProperty')ws++;return Promise.resolve(n==='getListMainSinks'?{amError:0,listMainSinks:[]}:{amError:0,listSoundProperties:[]});}});}};
 return load.apply(this,arguments);
};
process.env.MGU_RENDERER='software';
function summary(){return {version,mode,node:process.version,trace,map,acks,open,foreign,ws,frame,issue};}
(async()=>{
 try{require(root);}catch(e){issue=e.message;}
 for(let n=0;n<40&&!acks&&!issue;n++)await wait(30);
 await wait(120);
 if(app && mode==='foreign')app.emit('entryPointExecute','not-ours','ENTRY_POINT','foreign');
 else if(app && !['background','cold-foreground','cold-background-tap','cold-late-active','cold-late-hide','cold-late-denied','cold-initial-hidden','cold-initial-unknown','cold-double-hidden','cold-sourced-hide','cold-initial-then-hide','cold-visible-then-hide','sdk-event-pending','sdk-double-event','sdk-config-no-rhmi','own-entry','own-entry-denied','own-entry-foreign','open-invalid-once','open-invalid-hide','open-permission-denied'].includes(mode)) {
   app.emit('entryPointExecute',uuid,'ENTRY_POINT','tap');await wait(140);
   if(mode==='reopen'){app.rhmiApplication.c.MAIN.emit('visible',{visible:false});app.emit('entryPointExecute',uuid,'ENTRY_POINT','tap after Home');}
   if(mode==='duplicate')app.emit('entryPointExecute',uuid,'ENTRY_POINT','duplicate');
 }
 await wait(mode.startsWith('open-')?1150:450);
 if(process.env.EQ_FRAME&&rf.length)fs.copyFileSync(rf[rf.length-1],process.env.EQ_FRAME);
 console.log(JSON.stringify(summary()));
 const deny=['map-denied','active-denied','init-denied','foreign','background','cold-late-hide','cold-late-denied','cold-double-hidden','cold-sourced-hide','cold-initial-then-hide','cold-visible-then-hide','sdk-config-no-rhmi','own-entry-denied','open-invalid-hide','open-permission-denied'].indexOf(mode)>=0;
 A(!issue);A(ws===0);A(journal.some(x=>x.endsWith('SDK_BOOT_START')));A(journal.some(x=>x.endsWith('SDK_BOOT_EXPORTS_READY')));A(journal.length<=32);if(mode==='own-entry')A(trace.includes('own-init')&&trace.includes('own-enabled'));if(mode==='own-entry-foreign')A(!trace.includes('own-init'));if(mode==='sdk-config-no-rhmi')A(acks===1);if(mode==='sdk-double-event')A(acks===1);if(mode==='open-invalid-once')A(trace.filter(x=>x==='open-request').length===2);if(mode==='open-invalid-hide'||mode==='open-permission-denied')A(trace.filter(x=>x==='open-request').length===1);A(foreign===0);A(open===(deny?0:mode==='reopen'?2:1));
 if(!deny)A(frame>0&&map>0&&acks>0);if(['active-denied','init-denied'].includes(mode))A(trace.indexOf('open-request')===-1);
 process.exit(0);
})().catch(e=>{console.error('FAIL '+String(e.message));process.exit(1);});
