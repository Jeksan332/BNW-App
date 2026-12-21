'use strict';
// Local rendering only. Inject a memory-backed provider before starting the packaged app.
const fs=require('fs'),path=require('path'),assert=require('assert'),{headUnit}=require('../kit/tools/hu-stub');
// Usage: node tools/check_audio_ui.js STAGE [OUTPUT] [ID7|ID8]. STAGE contains source/javascript.
const out=path.resolve(process.argv[2]||'dist/getproger_eq_config'), wait=ms=>new Promise(r=>setTimeout(r,ms));
let png,cv,reads=0;
const parent=path.resolve(process.argv[3]||'preview/audio');
fs.mkdirSync(parent,{recursive:true});
const run=fs.mkdtempSync(path.join(parent,"check-")), values=Array(13).fill(0),calls=[];
const hu=headUnit(out,{dataDir:run,sets:{language:'ru',renderer:'software'},image:async(n,c)=>{png=Buffer.isBuffer(c)?c:c.png()}});
const row={sample:'SET1',sampleName:'DEMO'};
hu.ctx.signals={async proxy(name){if(name.endsWith('CommandControl'))return {};assert(name.endsWith('IGPCommand'));return {async getValue(k){assert.equal(k,'sampleSetStatus');return row}}},async on(){},async call(p,m,a){
 if(m==="setMainSinkSoundProperty"){assert.equal(a.sinkID,1);const {type,value}=a.soundProperty;assert(type>=2&&type<=12&&Math.abs(value)<=10);calls.push("set"+type);values[type]=value;return {amError:0}}
 if (m==="getListMainSinkSoundProperties")calls.push("read");
 if(m==='getListMainSinks')return {amError:'E_OK',listMainSinks:[{sinkID:1,name:'MainSink',volume:25}]};
 if(m==='getListMainSinkSoundProperties')return {amError:0,listSoundProperties:Array.from({length:11},(_,i)=>({type:2+i,value:values[2+i]}))};
 assert.equal(m,'getAllSampleSets');reads++;return {listSampleNames:[row]};
}};
const originalSignals=hu.ctx.signals;
const volumeProxy={async getValue(field){assert.equal(field,'currentVolGroup');return 2;}};
let volumeReads=0,volumeEvent,volumeValue=25;
hu.ctx.signals={...originalSignals,
 async on(p,name,cb){if(p===volumeProxy&&name==='groupVolumeChanged')volumeEvent=cb;},
 async proxy(name,...args){return name.endsWith('.AudioControl')?volumeProxy:originalSignals.proxy(name,...args)},
 async call(p,m,a,...rest){
  if(p!==volumeProxy)return originalSignals.call(p,m,a,...rest);
  assert.equal(a.volgroup,2);
  if(m==='getGroupVolumeParameter')return {parameterKeyValues:[{key:0,value:0},{key:1,value:50}]};
  assert.equal(m,'getGroupVolume');volumeReads++;return {volume:volumeValue};
 }
};
const Module=require('module'),load=Module._load;
let codingReads=0,codingOffline=false;
Module._load=function(name,parent){
 if(name==='codings'&&parent&&path.basename(parent.filename)==='hu-audio.js'){
  return {CodingAudioBroadcastProxy:class {
   isCodingValid(){return true}
   isDefaultCoding(){return false}
   getAUDIO_SYSTEM(){codingReads++;if(codingOffline)throw Error('offline');return 3}
  }};
 }
 return load.apply(this,arguments);
};
const canvas=hu.ctx.canvas;hu.ctx.canvas=(...args)=>(cv=canvas(...args));hu.start();
const d=hu.display,model=process.argv[4],screen={ID7:{w:1920,h:720},ID8:{w:2880,h:960}}[model];
if(model){
 assert(screen,'expected ID7 or ID8');
 hu.ui.isVisible=n=>n==='MAIN';
 d.gpu={ready:true,native:true,touch:true,screen,place(){},claim(r){this.claims=r},grab(){},frame(){},show(){}};
 d._place();assert(d.own()&&d.active());
}
// Round-trip logical targets through physical pixels just as the renderer does.
function touch(phase,x,y){
 const p=d.place;
 const px=Math.round(p.x+p.ox+x*p.scale),py=Math.round(p.y+p.oy+y*p.scale);
 assert(px>=0&&px<screen.w&&py>=(model==='ID8'?76:0)&&py<(model==='ID8'?840:screen.h));
 x=(px-p.x-p.ox)/p.scale;y=(py-p.y-p.oy)/p.scale;
 if(phase===1)assert(d.gpu.claims.some(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h),'unclaimed touch');
 d._touch(phase,x,y);
}
function click(t){
 for(const phase of [1,3])touch(phase,t.x+t.w/2,t.y+t.h/2);
}

let closed=false;
hu.ui.close=async id=>{assert.equal(id,'MAIN');closed=true;};
function checkFrame(){
 for(const t of cv.targets){
  assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520,t.key+' bounds');
  for(const other of cv.targets)if(other!==t){
   const x=t.x+t.w/2,y=t.y+t.h/2;
   assert(!(x>=other.x&&x<=other.x+other.w&&y>=other.y&&y<=other.y+other.h),t.key+' overlaps '+other.key);
  }
 }
}
async function render(){await hu.loopFn();checkFrame()}
async function tab(i){
 if(screen){assert.deepStrictEqual(d.tabs.map(q=>q.i),[0,1,2,3,4,5]);click(d.tabs[i]);}
 else d.onTab(i);
 await render();
 if(screen)assert.equal(d.tabInfo.sel,i);
}
function target(key){let t=cv.targets.find(t=>t.key===key);assert(t,key+' missing '+cv.targets.map(v=>v.key));return t}
async function tap(key){
 const t=target(key);
 if(screen)click(t);else d.onTap(t.x+t.w/2,t.y+t.h/2);
 await wait(140);await render()
}
function save(name){if(!screen)fs.writeFileSync(path.join(run,name+'.png'),png)}
(async()=>{
 await wait(170);await render();
 assert(volumeReads>0);
 const labelsSeen=[],drawText=cv.text;
 cv.text=function(label,...args){labelsSeen.push(String(label));return drawText.call(this,label,...args);};
 volumeValue=23;volumeEvent({volgroup:2,volume:23});await render();
 assert(labelsSeen.includes('23'));cv.text=drawText;
 assert.equal(calls.filter(x=>x.startsWith('set')).length,0);
 const levels=[2,1,2,3,-1,-2,-3];
 const keys=['eq100','eq200','eq500','eq1k','eq2k','eq5k','eq10k'];
 for (const [i,id] of keys.entries()){
  const t=target('slider-'+id);
  const move=screen?touch:t.touch,x=t.x+t.w/2,y=265-levels[i]*10;
  move(1,x,265);move(2,x+(i===0?143:0),y);
  if(i===0){await render();save('drag');assert.equal(values[7],0);}
  move(3,x,y);
  await wait(120);await render();assert.equal(values[6+i],levels[i],id);
 }
 await tap('plus-bass');await tap('minus-treble');assert.equal(values[2],1);assert.equal(values[3],-1);
 assert.deepStrictEqual(values.slice(6),levels);
 save('eq');await tap('flat');assert(values.every(v=>v===0));
 await tab(1);await tap('plus-balance');await tap('plus-fader');assert.deepStrictEqual(values.slice(4,6),[1,-1]);
 const pad=target('scene-position'),cx=pad.x+pad.w/2,cy=pad.y+pad.h/2;
 const drag=screen?touch:pad.touch,start=calls.length;
 drag(1,cx,cy);drag(2,cx+90,cy-44);await wait(140);await render();
 assert.equal(calls.length,start);
 drag(3,cx+90,cy-44);await wait(140);await render();
 assert.deepStrictEqual(values.slice(4,6),[6,-4]);assert.deepStrictEqual(calls.slice(start).filter(x=>x.startsWith('set')),['set4','set5']);
 save('scene');
 const beforeCancel=calls.length;
 drag(1,cx,cy);drag(3,cx-250,cy);await wait(140);await render();
 assert.equal(calls.length,beforeCancel);
 if(screen){
  const ccu=(k,button)=>d._ccu({frontRotaryEncoderOperation:k,frontRotaryEncoderPushButton:button,frontRotaryEncoderDeflection:0});
  const press=async k=>{ccu(k,1);ccu(k,0);await render()};
  d.focusKey='tgt:scene-position';ccu(0,0);
  await press(0);ccu(1,0);await wait(140);await render();assert.deepStrictEqual(values.slice(4,6),[7,-4]);
  await press(1);ccu(2,0);await wait(140);await render();assert.deepStrictEqual(values.slice(4,6),[7,-5]);
  await press(2);assert.equal(target('scene-position').turn,undefined);
 }
 await tap('reset-scene');assert(values.every(v=>v===0));
 await tab(0);const n=calls.length;await tap('home-preset-next');assert.equal(calls.length,n);
 await tap('home-preset-apply');assert(calls.length>n);
 assert(!cv.targets.some(t=>t.key==='home-preset-apply'));save('eq');
 await tap('flat');const count=calls.length;
 for(const key of ['Soft','Flat','Night'])await tap('quick-'+key);
 assert.equal(calls.length,count);save('home');
 await tap('home-preset-name');target('apply-preview');
 await tab(2);await tap('profile-3');save('preset');
 await tap('apply-preview');
 assert.deepStrictEqual(values.slice(6),[2,1,0,0,-1,-2,-2]);
 assert.deepStrictEqual(values.slice(2,4),[0,0]);const after=calls.length;
 await tab(3);assert(!cv.targets.some(t=>t.key==='surround'));save('surround');
 await tab(5);save('about');await tab(4);save('settings');assert.equal(codingReads,0);await tap('coding-open');target('coding-load');
 assert.deepStrictEqual(cv.targets.map(t=>t.key),['back','coding-load']);
 await tap('coding-load');save('coding');
 await tap('back');assert(!closed);target('coding-open');
 await tap('language-en');await tap('coding-open');save('coding-en');await tap('back');
 assert.equal(codingReads,3);
 await tap('coding-open');
 const originalText=cv.text,labels=[];
 cv.text=function(label,...args){labels.push(label);return originalText.call(this,label,...args);};
 codingOffline=true;await tap('coding-load');labels.length=0;await render();
 assert(labels.includes('Coding read failed')&&!labels.includes('0x03'));
 assert(labels.some(label=>String(label).startsWith('Current HU profile unavailable')));
 codingOffline=false;await tap('coding-load');labels.length=0;await render();
 assert(labels.includes('0x03')&&!labels.includes('Coding read failed'));
 cv.text=originalText;await tap('back');
 assert.equal(calls.length,after);assert.equal(reads,0);
 await tap('gong-read');assert.equal(reads,1);save('settings-en');
 await tab(5);save('about-en');await tap('back');assert(closed);assert.equal(calls.length,after);
 for(const [i,t] of calls.entries())if(t.startsWith('set'))assert.equal(calls[i+1],'read');
 console.log('PASS 6 screens, 7 band gestures, bass, treble, scene, preview, confirm, reset, language, read-only gongs, back');
 console.log(run,calls.filter(t=>t.startsWith('set')).length,'mock writes, each followed by read');
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)})
