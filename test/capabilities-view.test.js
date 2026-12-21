'use strict';
const assert=require('assert'),Module=require('module');let header;
const old=Module._load;Module._load=function(n,p){if(n==='./kit/gauges'&&/getproger_eq_config\/view\.js$/.test(p.filename.split(String.fromCharCode(92)).join('/')))return {frame(r,t,tabs,sel){header={tabs,sel};}};return old.apply(this,arguments);};
const view=require('../apps/getproger_eq_config/view');Module._load=old;
const M=require('../apps/getproger_eq_config/profile-model');
const canvas={clear(){},fillRect(){},line(){},text(){},roundRect(){},circle(){}};
const a={toggleEdit(){},touchEdit(){},profile(){},preview(){},applyPreview(){},resetProfile(){},resetScene(){},toggleSurround(){},toggleDebug(){},skin(){},language(){},edit(){}};
const s={audioType:'harman',tab:'Profiles',names:['Classical','Rock'],selected:'Classical',active:'Classical',draft:M.defaults('Classical'),available:{bass:true,treble:true,eq100:true,surround:true,balance:true,fader:true},scene:{balance:-7,fader:7},ticks:{},surround:true,status:'',targets:[]};
view.draw(canvas,{},s,a);assert.deepStrictEqual(header.tabs,['Equalizer','Scene','Presets','Surround','Settings','About']);assert.deepStrictEqual(s.targets.filter(x=>x.key.startsWith('slider-')).map(x=>x.key),['slider-eq100']);
s.tab='Presets';s.names=Array.from({length:13},(_,i)=>'Profile '+i);s.profileScroll=350;s.preview='Profile 12';view.draw(canvas,{},s,a);assert(s.targets.some(x=>x.key==='profile-12'));assert(!s.targets.some(x=>x.key==='profile-0'));assert(canvas.scroll);
assert(!s.targets.some(x=>x.key==='apply-preview'),'a partial EQ cannot apply a full preset');
M.eqIds.forEach(id=>{s.available[id]=true;});view.draw(canvas,{},s,a);
assert(s.targets.some(x=>x.key==='apply-preview'));
s.tab='Scene';view.draw(canvas,{},s,a);assert(s.targets.some(x=>x.key==='reset-scene'));assert(s.targets.some(x=>x.key==='slider-balance'));assert(s.targets.some(x=>x.key==='slider-fader'));
s.tab='Surround';view.draw(canvas,{},s,a);assert(s.targets.some(x=>x.key==='surround'));assert(!s.targets.some(x=>x.key==='slider-surroundLevel'));s.available.surroundLevel=true;s.surroundLevel=2;view.draw(canvas,{},s,a);assert(s.targets.some(x=>x.key==='slider-surroundLevel'));
assert.deepStrictEqual([0,80,230,380,530,680,800].map(view.levelAt),[-2,-2,-1,0,1,2,2]);
let touched; a.edit=(id,value)=>{touched=[id,value];};
const surroundSlider=s.targets.find(x=>x.key==='slider-surroundLevel');surroundSlider.touch(1,230,315);assert.deepStrictEqual(touched,['surroundLevel',-1]);surroundSlider.touch(2,680,315);assert.deepStrictEqual(touched,['surroundLevel',2]);
s.tab='Settings';view.draw(canvas,{},s,a);assert.deepStrictEqual(header.tabs,['Equalizer','Scene','Presets','Surround','Settings','About']);assert(!s.targets.some(x=>x.key.startsWith('audio-')));assert.strictEqual(s.targets.filter(x=>x.key.startsWith('skin-')).length,5);
let reads=0;a.readGongs=()=>reads++;
const labels=[];canvas.text=label=>labels.push(label);
s.gongs={active:{id:0,name:'Sample A'}};
view.draw(canvas,{},s,a);assert(labels.includes('Sample A'));
assert.strictEqual(reads,0);s.targets.find(t=>t.key==='gong-read').run();assert.strictEqual(reads,1);
s.language='ru';s.gongs=null;view.draw(canvas,{},s,a);
assert(labels.includes('Считать'));assert(labels.includes('Недоступно'));
console.log('PASS profiles, scene, surround, audio type and signal tone views');

s.tab='About';view.draw(canvas,{},s,a);assert.deepStrictEqual(s.targets.map(t=>t.key),['back']);
let backs=0;a.back=()=>backs++;
for(const tab of ['Profiles','Scene','Presets','Surround','Settings','About']){
    s.tab=tab;view.draw(canvas,{},s,a);s.targets.find(t=>t.key==='back').run();
}
assert.strictEqual(backs,6);
