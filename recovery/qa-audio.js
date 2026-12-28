'use strict';
// Exercise the actual staged app from the new archive, not the previous build.
const assert = require('assert').strict, fs=require('fs'), os=require('os'), path=require('path');
const {headUnit}=require('../kit/tools/hu-stub');
const {create}=require('../safe-package/audio-access');
const stage=path.resolve(process.argv[2]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'bnw-safe-'));
let images=0, writes=0, captured;
const values={};for(let k=2;k<=12;k++)values[k]=0;
const iface='org.genivi.am.commandinterface.CommandControl';
const audio={async init(){},async subscribe(){},async callMethod(name,args){
    if(name==='getListMainSinks')return {amError:0,listMainSinks:[{sinkID:1,name:'MainSink',volume:30}]};
    if(name==='getListMainSinkSoundProperties')return {amError:0,listSoundProperties:Object.keys(values).map(k=>({type:Number(k),value:values[k]}))};
    if(name==='setMainSinkSoundProperty'){assert.equal(args.sinkID,1);values[args.soundProperty.type]=args.soundProperty.value;writes++;return {amError:0};}
    throw Error('Forbidden mock call '+name);
}};
const hu=headUnit(stage,{dataDir:dir,sets:{layout:'full',renderer:'software',language:'ru',skin:'m'},image:async (n,cv)=>{images++;captured=cv;}, log:{info(){},warn(){},error(e){throw e;},debug(){}}});
hu.ctx.signals=create({async buildProxy(c,i){assert.equal(i,'1');return audio;}},()=>({}));
(async()=>{hu.start();await new Promise(r=>setTimeout(r,300));await hu.loopFn();assert(images>0);assert(captured);assert.equal(writes,0,'opening must not write sound properties');assert.equal(hu.ctx.spec.version,JSON.parse(fs.readFileSync(path.join(stage,'source','package.json'),'utf8')).version);
 // The app renders and has named controls. A UI action through the render target changes only its own requested sound setting.
 const targets=hu.display.pageTargets||[];console.log('Rendered frames:',images,'controls:',targets.length);assert(targets.length>0);
 const band=targets.find(t=>t.key==='slider-eq100');assert(band);band.run();await hu.loopFn();const knob=hu.display.pageTargets.find(t=>t.key==='slider-eq100');assert(knob && typeof knob.turn==='function');knob.turn(1);await new Promise(r=>setTimeout(r,450));await hu.loopFn();assert.equal(values[6],1);assert.equal(writes,1);assert(Object.keys(values).filter(k=>+k!==6).every(k=>values[k]===0));const flat=hu.display.pageTargets.find(t=>t.key==='quick-Flat');assert(flat);flat.run();await new Promise(r=>setTimeout(r,450));assert.equal(values[6],0);console.log('PASS candidate boots with mock HMI, changes only the 100 Hz band and resets it; no startup write');
})().then(()=>{fs.rmSync(dir,{recursive:true,force:true});process.exit(0);},e=>{console.error(e);fs.rmSync(dir,{recursive:true,force:true});process.exit(1);});
