'use strict';
// Four standard RHMI button actions; these do not synthesize touches or create new audio services.
const ids=['EQ_PAGE','EQ_BAND','EQ_MINUS','EQ_PLUS'];
function bind(ctx,s,a,M){
 const ui=ctx.ui,disp=ctx.display;if(!ui||!ui.rhmi||typeof ui.rhmi.getByName!=='function'||typeof ui.onClick!=='function')return ()=>{};
 if(ids.some(id=>!ui.rhmi.getByName(id)))return ()=>{};
 let at=0,labels='',enabled='';
 const own=()=>!!(disp&&disp.own&&disp.active&&disp.own()&&disp.active());
 const live=()=>!!(ui.isVisible&&ui.isVisible('MAIN')&&(!ui.hasFocus||ui.hasFocus('MAIN'))&&!own());
 const send=fn=>{try{Promise.resolve(fn()).catch(()=>{});}catch(_){}};
 const getBand=()=>M.eqIds[at];const eq=()=>s.tab==='Profiles';
 function refresh(){
  const ru=s.language!=='en',id=getBand(),hz=M.frequencies[at],ready=!!s.available[id],v=s.ticks[id];
  const label=(ru?'Полоса ':'Band ')+hz+(ru?' Гц':' Hz')+(ready&&Number.isInteger(v)?': '+(v>0?'+':'')+v:'');
  const names={Profiles:'Эквалайзер',Scene:'Сцена',Presets:'Пресеты',Surround:'Объём',Settings:'Настройки',About:'О программе'};
  const page=(ru?'Экран: ':'Page: ')+(ru?(names[s.tab]||s.tab):s.tab),next=[page,label,'−1','+1'].join('|');
  if(next!==labels){labels=next;[page,label,'−1','+1'].forEach((t,i)=>{if(ui.text)send(()=>ui.text(ids[i],t));});}
  const bits=[eq()&&ready&&!s.writing&&v>-10,eq()&&ready&&!s.writing&&v<10];
  if(String(bits)!==enabled){enabled=String(bits);bits.forEach((v,i)=>{if(ui.enabled)send(()=>ui.enabled(ids[i+2],!!v));});}
 }
 ids.forEach(id=>{if(ctx.hideButton)ctx.hideButton(id);});
 ui.onClick(ids[0],()=>{if(!live())return;const ts=require('./tabs').entries(s.audioType);a.tab((ts.indexOf(s.tab)+1)%ts.length);refresh();});
 ui.onClick(ids[1],()=>{if(!live())return;if(eq())at=(at+1)%M.eqIds.length;else a.tab(0);s.editing=s.available[getBand()]?getBand():null;refresh();});
 const delta=n=>{if(!live()||!eq()||s.writing||!s.available[getBand()])return;const v=s.ticks[getBand()];if(!Number.isInteger(v)||v+n< -10||v+n>10)return;s.editing=getBand();a.edit(getBand(),v+n);};
 ui.onClick(ids[2],()=>delta(-1));ui.onClick(ids[3],()=>delta(1));return refresh;
}
module.exports={bind};
