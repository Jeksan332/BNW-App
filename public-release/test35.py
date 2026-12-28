#!/usr/bin/env python3
"""Actual old/new kit and both RHMI descriptors, synthetic SDK, no vehicle."""
import argparse, concurrent.futures, json, subprocess, tarfile
from pathlib import Path
JS=r"""
const fs=require('fs'),p=require('path'),EE=require('events'),Mod=require('module'),A=require('assert');
const {source,spec,desc,appDesc,hmi,version,mode}=JSON.parse(fs.readFileSync(0,'utf8'));
const realNow=Date.now.bind(Date),t0=realNow(),baseSetTimeout=setTimeout,baseSetInterval=setInterval,scale=10;
const elapsed=()=>Math.round((realNow()-t0)*scale);
Date.now=()=>t0+elapsed(); global.setTimeout=(fn,ms,...a)=>baseSetTimeout(fn,Math.max(1,ms/scale),...a);
global.setInterval=(fn,ms,...a)=>baseSetInterval(fn,Math.max(1,ms/scale),...a);
const trace=[],logs=[], uuid=appDesc.application.entryPoints[0].uuid;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let registered=false,acks=0,opens=0,maps=0,impls=0,attempts=0,foreign=0,activeAttempts=0,app,finished=false;
const note=n=>trace.push([n,elapsed()]);
const slow=['slow-valid','hide-slow','shutdown-slow','expired-tap'].includes(mode);
class C extends EE {
 constructor(id,d){super();this.id=+id;this.name=d.name;this._uiDescription=d;}getId(){return this.id;}
 updateResources(){if(this.name==='SETTINGS')note('settings-resources');return wait(!slow?0:(this.name==='SETTINGS'?3200:this.name==='MAIN'?1200:0));}
 setValue(){return Promise.resolve();}setRowCount(){return Promise.resolve();}setProperty(){return Promise.resolve();}
 getStringBundle(){return {setStrings(){return Promise.resolve();}};}
}
class H extends EE {
 constructor(){super();this.c={};Object.keys(desc.containers).forEach(id=>{const d=desc.containers[id];this.c[d.name]=new C(id,d);Object.keys(d.components||{}).forEach(cid=>{const k=d.components[cid];this.c[k.name]=new C(cid,k);});});}
 getByName(n){return this.c[n];}
 mapEntryState(id,state){note('map');if(id!==uuid){foreign++;return Promise.reject(Error('DENIED'));}A(state.name==='MAIN');maps++;if(mode==='map-denied')return Promise.reject(Error('PERMISSION_DENIED'));if(mode==='map-pending')return new Promise(()=>{});return wait(slow?2200:10);}
 openEntryState(id){note('open-request');attempts++;if(id!==uuid){foreign++;return Promise.reject(Error('DENIED'));}if(!registered||!acks)return Promise.reject(Error('NOT_READY'));if(mode==='open-denied')return Promise.reject(Error('PERMISSION_DENIED'));if(mode==='retry-invalid'&&attempts===1)return Promise.reject(Error('INVALID_UUID'));if(mode==='retry-cancel'&&attempts===1){app.emit('changeVisibility',{visible:false,reason:'OTHER_APP'});return Promise.reject(Error('INVALID_UUID'));}if(elapsed()>10000 && ['slow-valid','expired-tap'].includes(mode))return Promise.reject(Error('INVALID_UUID'));opens++;this.c.MAIN.emit('visible',{visible:true});return Promise.resolve();}
 closeState(){return Promise.resolve();}openState(){return Promise.resolve();}
}
class O extends EE {
 constructor(){super();app=this;this.startReason=['background','background-foreign'].includes(mode)?'CONFIG_STATE':'ENTRY_POINT';}
 start(){note('start');this.emit('appStatusProxyReady');
  if(mode==='initial-hidden')this.emit('changeVisibility',{visible:false});
  if(mode==='early-event'||mode==='early-event-pending'){
    this.emit('initialized');note('event no RHMI');
    const late=wait(800).then(()=>{this.rhmiApplication=new H();note('RHMI ready');});
    return mode==='early-event-pending'?new Promise(()=>{}):late;
  }
  if(mode==='background'){this.emit('initialized');return Promise.resolve();}
  if(mode==='no-rhmi'){this.emit('initialized');return Promise.resolve();}
  if(mode==='hide-slow')setTimeout(()=>{note('hide');this.emit('changeVisibility',{visible:false,reason:'OTHER_APP'});},1800);
  if(mode==='shutdown-slow')setTimeout(()=>{note('shutdown');this.emit('shutdown');},1800);
  if(mode==='tap-then-hidden'){this.emit('entryPointExecute',uuid);this.emit('changeVisibility',{visible:false,reason:'OTHER_APP'});}
  if(mode==='expired-tap')this.emit('entryPointExecute',uuid);
  return wait(100).then(()=>{this.rhmiApplication=new H();note('RHMI ready');if(mode!=='promise-only'){this.emit('initialized');if(mode==='duplicate-ready')this.emit('initialized');}});
 }
 getEntryPoints(){return [{getDescription:()=>({uuid}),init:()=>{note('entry-init');return wait(slow?2200:10);},setAvailability:()=>{note('entry-enable');return wait(slow?2200:10);}}]}
 registerActive(){
  const seq=++activeAttempts;note('active '+seq);
  if(mode==='active-denied')return Promise.reject(Error('PERMISSION_DENIED'));
  if(mode==='stale-active'&&seq===1)return wait(650).then(()=>{note('active old refused');throw Error('NOT_READY');});
  if(mode==='latest-denied'&&seq===1)return wait(650).then(()=>{registered=true;note('old active success');});
  if(mode==='latest-denied'&&seq===2)return wait(250).then(()=>{note('latest active refused');throw Error('PERMISSION_DENIED');});
  if(mode==='expired-tap')return wait(11000).then(()=>{registered=true;note('late active success');});
  return Promise.resolve().then(()=>{registered=true;note('active success '+seq);});
 }
 initialized(){note('ack requested');if(mode==='ack-denied')return Promise.reject(Error('PERMISSION_DENIED'));return wait(['stale-active','latest-denied'].includes(mode)?1000:10).then(()=>{acks++;note('ack');});}
 getLastExecutedEntryPointUuid(){return this.startReason==='ENTRY_POINT'?uuid:null;}
 registerHmiVisible(){return Promise.resolve();}unregisterHmiVisible(){return Promise.resolve();}
 getVisibilityData(){return {reason:this.startReason};}
}
const log={info(){},debug(){},warn(){},error(){}};
const sdk={OnlineApp:O,logging:{getSDKLogger(){return log;}}};global.__eqdspLinkedSdk=sdk;
const fakeFs={...fs,readFileSync(name){if(name.endsWith('app-spec.json'))return JSON.stringify(spec);if(name.endsWith('rhmiData/application.json'))return JSON.stringify(appDesc);throw Error('missing');},existsSync(){return false;},readdirSync(){return [];},appendFileSync(name,text){logs.push(text.trim());},writeFileSync(){},renameSync(){},unlinkSync(){}};
class Display {constructor(){}label(){} }
class HmiText {constructor(){}set(){return Promise.resolve();} }
const m=new Mod('/virtual/app/source/javascript/kit/mgu.js');m.filename='/virtual/app/source/javascript/kit/mgu.js';
m.require=(name)=>({'fs':fakeFs,'path':p,'oap-sdk':sdk,'./themes':{theme(){return {}; }},'./display':{Display},'./hmi-text':{HmiText},'./sheet':{listSheet(){}},'./signals':{}}[name]||require(name));
m._compile(source,m.filename);
const exit=process.exit;
function finish(){
 if(finished)return;finished=true;
 console.log(JSON.stringify({version,mode,hmi,acks,opens,maps,impls,attempts,foreign,activeAttempts,trace,logs:logs.filter(l=>/FATAL|ENTRY_REFUSED|INIT_REFUSED|OPEN_REFUSED|ACTIVE_REFUSED|TAP_EXPIRED/.test(l)).slice(0,10)}));
 exit.call(process,0);
}
process.exit=finish;
m.exports.run({start(){impls++;note('ui-impl-start');}}).catch(e=>{trace.push('ERROR '+e.stack)});
if(mode==='background-foreign')setTimeout(()=>{app.emit('entryPointExecute','not-ours');},700);
if(mode==='duplicate-tap')setTimeout(()=>{app.emit('entryPointExecute',uuid);app.emit('entryPointExecute',uuid);},700);
if(mode==='reopen')setTimeout(()=>{app.rhmiApplication.c.MAIN.emit('visible',{visible:false});app.emit('changeVisibility',{visible:false,reason:'OTHER_APP'});app.emit('entryPointExecute',uuid);},900);
const long=slow||['no-rhmi','map-pending'].includes(mode);
setTimeout(finish,long?16000:3500);
"""
MODES=['regular','promise-only','duplicate-ready','early-event','early-event-pending','background','background-foreign','no-rhmi','initial-hidden','tap-then-hidden','stale-active','latest-denied','active-denied','ack-denied','map-denied','map-pending','open-denied','slow-valid','hide-slow','shutdown-slow','expired-tap','retry-invalid','retry-cancel','duplicate-tap','reopen']
EXPECT={'regular':(1,1),'promise-only':(1,1),'duplicate-ready':(1,1),'early-event':(1,1),'early-event-pending':(1,1),'background':(1,0),'background-foreign':(1,0),'no-rhmi':(0,0),'initial-hidden':(1,1),'tap-then-hidden':(1,0),'stale-active':(1,1),'latest-denied':(1,0),'active-denied':(1,0),'ack-denied':(0,0),'map-denied':(1,0),'map-pending':(1,0),'open-denied':(1,0),'slow-valid':(1,1),'hide-slow':(1,0),'shutdown-slow':(0,0),'expired-tap':(1,0),'retry-invalid':(1,1),'retry-cancel':(1,0),'duplicate-tap':(1,1),'reopen':(1,2)}
def main():
 parser=argparse.ArgumentParser()
 parser.add_argument('--base',type=Path,required=True);parser.add_argument('--candidate',type=Path,required=True);parser.add_argument('--output',type=Path,required=True);parser.add_argument('--node',default='node')
 a=parser.parse_args();cases=[]
 for version,filename in [('0.34',a.base),('0.35',a.candidate)]:
  with tarfile.open(filename) as f:
   source=f.extractfile('package/javascript/kit/mgu.js').read().decode()
   for hmi in ['ID7','ID8']:
    for mode in MODES:
     cases.append({'source':source,'spec':json.load(f.extractfile('package/javascript/kit/app-spec.json')),'desc':json.load(f.extractfile(f'package/rhmiData/uiDescriptions/{hmi}/uiDescription.json')),'appDesc':json.load(f.extractfile('package/rhmiData/application.json')),'version':version,'hmi':hmi,'mode':mode})
 def run(payload):
  r=subprocess.run([a.node,'-e',JS],input=json.dumps(payload),text=True,capture_output=True,timeout=12)
  if not r.stdout:return {'error':r.stderr,'version':payload['version'],'mode':payload['mode'],'hmi':payload['hmi']}
  return json.loads(r.stdout.splitlines()[0])
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(run,cases))
 bad=[];reported={}
 for row in results:
  mode,hmi,version=row['mode'],row['hmi'],row['version']
  if 'error' in row:
   bad.append(row);continue
  if version=='0.35':
   expected=EXPECT[mode]
   if (row['acks'],row['opens'])!=expected or row['foreign']!=0 or row['impls']>1:bad.append(row)
   if mode in ['regular','slow-valid','early-event','stale-active']:
    trace={pair[0]:pair[1] for pair in row['trace'] if isinstance(pair,list)}
    if 'open-request' not in trace or 'settings-resources' not in trace or trace['open-request']>trace['settings-resources']:bad.append({'bad_order':row})
  reported[version,hmi,mode]=row
 for hmi in ['ID7','ID8']:
  for mode in ['early-event','stale-active','slow-valid']:
   old=reported['0.34',hmi,mode];new=reported['0.35',hmi,mode]
   if old['opens']!=0 or new['opens']!=1:bad.append({'ab_failure':(old,new)})
 report={'node':subprocess.check_output([a.node,'--version'],text=True).strip(),'cases':len(results),'candidate_pass':50-len([x for x in bad if 'ab_failure' not in x]),'failures':bad,'results':results,'limits':'Modeled SDK, no proprietary code, no vehicle, no GPU; timing accelerated 10x. Exact application kit and ID7/ID8 RHMI descriptions.'}
 a.output.write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps({k:v for k,v in report.items() if k!='results'},indent=2))
 for mode in MODES:print(mode,[(h,reported.get(('0.34',h,mode),{}).get('opens'),reported.get(('0.35',h,mode),{}).get('opens')) for h in ['ID7','ID8']])
 if bad:raise SystemExit(1)
if __name__=='__main__':main()
