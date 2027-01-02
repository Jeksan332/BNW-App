'use strict';
const G=require('./kit/gauges'),M=require('./profile-model'),Tabs=require('./tabs'),Appearance=require('./appearance'),Motorsport=require('./m-style'),Dial=require('./tone-dial'),Layout=require('./performance-layout');
const TOP=165,BOTTOM=365,MID=265,LEVEL_LEFT=80,LEVEL_RIGHT=680;
function tickAt(y,max){max=max||10;return Math.max(-max,Math.min(max,Math.round((MID-y)*max/100)));}
function levelAt(x){return Math.max(-2,Math.min(2,Math.round((x-LEVEL_LEFT)*4/(LEVEL_RIGHT-LEVEL_LEFT)-2)));}
const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v:'--';
function draw(r,theme,s,a){
 const sk=Appearance.skin(s.skin),l=Layout.geometry(r),x=l.x,dx=l.dx,ru=s.language!=='en',T=z=>Appearance.translate(z,s.language),R=(a,b)=>ru?a:b;
 const white=sk.text,dim=sk.dim,red=sk.select,blue=sk.accent,track=sk.track,targets=[];
 const light=sk.bright,plate=sk.panel,card=sk.button;const tabs=Tabs.entries(s.audioType,s.spectrumCenter),sel=tabs.indexOf(s.tab);
 function txt(v,xx,y,z,c,o){r.text(T(v),x(xx),y,z,c||white,o||{});}
 function raw(v,xx,y,z,c,o,max){let str=String(v);if(max&&typeof r.textWidth==='function'&&r.textWidth(str,z,o)>dx(max)){while(str.length>1&&r.textWidth(str+'…',z,o)>dx(max))str=str.slice(0,-1);str+='…';}r.text(str,x(xx),y,z,c||white,o||{});}
 function rect(xx,y,w,h,c){r.fillRect(x(xx),y,dx(w),h,c);}
 function ln(a,y,b,Y,c,width){r.line(x(a),y,x(b),Y,width||1,c);}
 function box(xx,y,w,h,c,edge){r.roundRect(x(xx),y,dx(w),h,8,c||card);if(edge)r.strokeRoundRect(x(xx),y,dx(w),h,8,1.5,edge);}
 function hit(key,xx,y,w,h,run){const t={key,x:x(xx),y,w:dx(w),h,r:8,run};targets.push(t);return t;}
 function button(key,label,xx,y,w,h,run,on,enabled){box(xx,y,w,h,on?sk.active:card,on?blue:track);if(on)rect(xx+3,y+h-4,w-6,3,red);txt(label,xx+w/2,y+h/2+8,22,enabled===false?dim:white,{align:'center',font:'bold'});if(enabled!==false&&typeof run==='function')hit(key,xx,y,w,h,run);}
 function section(label,xx,y){txt(label,xx,y,22,dim,{font:'bold'});}
 function back(){box(18,54,130,44,card,track);ln(31,76,45,63,white,3);ln(31,76,45,89,white,3);ln(31,76,55,76,white,3);txt(R('Назад','Back'),95,83,22,white,{align:'center',font:'bold'});if(typeof a.back==='function')hit('back',18,54,130,44,a.back);}
 function header(title){back();Motorsport.mark(r,x(166),60,24);txt(title,240,84,30,white,{font:'bold'});txt(s.audioType==='stereo'?'STEREO':'HARMAN KARDON',1555,82,21,light,{align:'right',font:'bold'});ln(18,105,1582,105,track,2);}
 function dial(id,label,xx,cy,radius){const vol=id==='volume',enabled=vol?Number.isInteger(s.volume):!!s.available[id],readOnly=vol,confirmed=vol?s.volume:s.ticks[id];const value=!vol&&s.tonePreview&&Number.isInteger(s.tonePreview[id])?s.tonePreview[id]:confirmed;const cx=x(xx),rr=radius;
  r.circle(cx,cy,rr+4,track);r.circle(cx,cy,rr+1,sk.dim);r.circle(cx,cy,rr-1,sk.bg);r.circle(cx,cy,rr-6,card);r.circle(cx,cy,rr-14,plate);r.circle(cx,cy,rr-21,card);
  r.arc(cx,cy,rr-5,rr+1,-130,130,track);for(let i=-10;i<=10;i++){const a=i*13*Math.PI/180;const z=rr+(i%5===0?13:9);r.line(cx+Math.sin(a)*(rr+5),cy-Math.cos(a)*(rr+5),cx+Math.sin(a)*z,cy-Math.cos(a)*z,i%5===0?2:1,dim);}
  if(!vol&&enabled&&Number.isFinite(value)){const a=Dial.clamp(value)*13,t=a*Math.PI/180,c=id==='treble'?'#57aefa':red;if(a!==0)r.arc(cx,cy,rr-5,rr+1,Math.min(0,a),Math.max(0,a),c,{round:true});r.circle(cx+Math.sin(t)*(rr-2),cy-Math.cos(t)*(rr-2),4,white);}
  if(vol&&enabled)r.arc(cx,cy,rr-5,rr+1,-130,130,'#46687b');
  if(s.editing===id)r.arc(cx,cy,rr+15,rr+17,-130,130,blue);
  txt(label,xx,cy-rr-23,24,white,{align:'center',font:'bold'});txt(vol?(Number.isInteger(value)?String(value):'--'):signed(value),xx,cy+18,Math.max(38,rr*.68),enabled?white:dim,{align:'center',font:'num'});
  txt(vol?R('УРОВЕНЬ','LEVEL'):R('ШАГИ','STEPS'),xx,cy+41,16,dim,{align:'center'});
  const note=vol?R('Только показ','Read only'):!enabled?R('Недоступно','Unavailable'):value!==confirmed?R('Применение…','Applying…'):R('Вращай / тяни','Rotate / drag');txt(note,xx,cy+rr+38,19,dim,{align:'center'});
  if(!enabled||vol)return;const t={key:'dial-'+id,x:cx-rr-12,y:cy-rr-12,w:(rr+12)*2,h:(rr+12)*2,r:9,run:()=>a.toggleEdit(id)};const g=Dial.gesture(()=>value,v=>a.edit(id,v),()=>{if(s.editing!==id)a.toggleEdit(id);},rr);t.touch=(phase,x,y)=>g(phase,x,y,cx,cy);if(s.editing===id)t.turn=d=>a.edit(id,Dial.clamp(value+d));targets.push(t);
 }
 function fader(id,label,xx,value,enabled){const chosen=s.editing===id,half=s.tab==='Scene'?75:48;box(xx-half,178,half*2,214,chosen?sk.active:plate,chosen?blue:track);txt(enabled?signed(value):'--',xx,159,28,enabled?white:dim,{align:'center',font:'num'});rect(xx-8,TOP+22,16,BOTTOM-TOP-24,track);for(let q=-10;q<=10;q+=2){const y=MID-q*8;ln(xx-24,y,xx-12,y,q===0?light:dim);ln(xx+12,y,xx+24,y,q===0?light:dim);}
  const v=Number.isFinite(value)?value:0,y=MID-v*8;if(enabled){rect(xx-5,Math.min(MID,y),10,Math.max(1,Math.abs(MID-y)),v>0?red:blue);box(xx-26,y-10,52,20,light,white);ln(xx-14,y,xx+14,y,sk.bg,2);}txt(label,xx,385,20,dim,{align:'center',font:'bold'});
  if(enabled){const t=hit('slider-'+id,xx-half+2,170,half*2-4,218,()=>a.toggleEdit(id));t.touch=(phase,tx,ty)=>{if(s.editing!==id)a.toggleEdit(id);a.edit(id,Math.max(-10,Math.min(10,Math.round((MID-ty)/8))));};if(chosen)t.turn=d=>a.edit(id,(Number.isFinite(value)?value:0)+d);}
 }
 function quick(xx,y,w,h,name){button('quick-'+name,name,xx,y,w,h,name==='Flat'?a.flat:()=>a.profile(name),s.active===name);}
 function smallSpectrum(xx,y,w,h){box(xx,y,w,h,plate,track);txt('M SPECTRUM',xx+15,y+30,22,white,{font:'bold'});const gx=xx+14,gy=y+48,gw=w-28,gh=107;for(let i=0;i<4;i++)ln(gx,gy+i*gh/3,gx+gw,gy+i*gh/3,track);const feed=s.spectrumCenter===true?require('./m-spectrum/page'):null;const frame=feed?feed.readFrame(s):null;const visual=feed?feed.displayBands(s,frame,Date.now()):null;if(visual){feed.bars((a,b,c,d,e)=>r.fillRect(x(a),b,dx(c),d,e),gx,gy,gw,gh,visual.db);if(visual.demo)txt('DEMO',xx+w-13,y+30,17,dim,{align:'right'});}else{box(gx+8,gy+35,gw-16,38,card,track);txt(s.spectrumCenter?R('Нет аудиоданных','No audio data'):R('Спектр выключен','Spectrum off'),xx+w/2,gy+60,19,dim,{align:'center'});}button('spectrum-shortcut',R('Открыть спектр','Open spectrum'),xx+12,y+h-50,w-24,39,a.openSpectrum,false,typeof a.openSpectrum==='function');}
 r.clear(sk.bg);
 // The entire app-owned viewport is filled, not the native status/back column or climate.
 r.gradientRect(x(8),45,dx(1584),458,[[0,sk.panel],[1,sk.bg]]);r.strokeRoundRect(x(8),45,dx(1584),458,10,1,track);Motorsport.rail(r,x(8),45,dx(1584));
 if(s.tab==='Profiles'){
  header('EQ DSP BMW M');
  if(s.audioType==='stereo'){
   section(R('ПРЕСЕТЫ','PRESETS'),26,138);['Soft','Flat','Night'].forEach((n,i)=>quick(26,153+68*i,260,57,n));box(26,369,260,75,plate,track);txt('STEREO',43,397,24,white,{font:'bold'});txt(R('Два регулятора тона','Two tone controls'),43,426,17,dim);
   ln(301,116,301,454,track,2);ln(1304,116,1304,454,track,2);dial('bass','BASS',477,270,77);dial('volume',R('ГРОМКОСТЬ','VOLUME'),800,265,101);dial('treble','TREBLE',1123,270,77);smallSpectrum(1319,119,252,239);button('flat','FLAT',1319,376,252,55,a.flat,false);
  }else{
   section(R('7-ПОЛОСНЫЙ EQ','7-BAND EQ'),27,134);txt(R('+/-10 шагов','+/-10 steps'),846,134,19,dim,{align:'right'});M.eqIds.forEach((id,i)=>fader(id,M.frequencies[i]<1000?M.frequencies[i]+' Hz':M.frequencies[i]/1000+' kHz',75+i*116,M.value(s.draft,id),!!s.available[id]));
   ['Soft','Flat','Night'].forEach((n,i)=>quick(28+i*273,410,250,42,n));ln(858,115,858,460,track,2);
   section(R('УПРАВЛЕНИЕ ЗВУКОМ','SOUND CONTROL'),880,134);dial('bass','BASS',982,267,64);dial('volume',R('ГРОМКОСТЬ','VOLUME'),1215,263,85);dial('treble','TREBLE',1450,267,64);button('flat','FLAT',1397,411,173,41,a.flat,false);txt(R('Штатный уровень','MainSink readback'),880,437,18,dim);
  }
 }else if(s.tab==='Presets'){
  header('Presets');const first=Math.min(Math.max(0,s.names.length-6),Math.floor((s.profileScroll||0)/50));s.names.slice(first,first+6).forEach((name,j)=>{const i=first+j,y=117+j*53,on=name===s.selected;box(26,y,420,48,on?sk.active:card,on?blue:track);txt(name,44,y+31,24,on?white:dim,{font:'bold'});if(s.active===name)txt('✓',420,y+31,24,light,{align:'right'});let t=hit('profile-'+i,26,y,420,48,()=>a.profile(name));t.navigate=d=>a.navigateProfile(i,d);});
  if(s.names.length>6){const max=(s.names.length-6)*50;rect(454,117,5,312,track);rect(454,117+(s.profileScroll||0)/max*181,5,131,dim);r.scroll={y:117,bar:{x:x(454),y:117,w:dx(5),h:312},focusItems:true};}
  ln(477,118,477,456,track,2);section(R('ВЫБРАННЫЙ ПРОФИЛЬ','SELECTED PROFILE'),505,145);txt(s.selected,505,192,42,white,{font:'bold'});txt(s.active===s.selected?R('Применён','Applied'):R('Предпросмотр сохранённых настроек','Stored profile preview'),505,230,21,dim);if(!M.equal(s.draft,M.defaults(s.selected)))button('reset-profile','RESET',1364,122,205,44,a.resetProfile);
  const ids=s.audioType==='stereo'?['bass','treble']:M.eqIds;ids.forEach((id,i)=>{const v=M.value(s.draft,id),px=520+i*(1000/ids.length),bw=Math.min(120,900/ids.length);box(px,263,bw,142,card,track);rect(px+bw/2-5,280,10,90,track);const pos=325-v*4;rect(px+bw/2-4,Math.min(325,pos),8,Math.max(1,Math.abs(325-pos)),red);txt(signed(v),px+bw/2,395,22,white,{align:'center'});txt(id==='bass'?'BASS':id==='treble'?'TREBLE':M.frequencies[i]+' Hz',px+bw/2,426,17,dim,{align:'center'});});
 }else if(s.tab==='Scene'){
  header('SCENE');section(R('БАЛАНС И ПЕРЕД / ЗАД','BALANCE AND FADE'),28,138);fader('balance','BALANCE',280,s.scene.balance,!!s.available.balance);fader('fader','FADE',560,s.scene.fader,!!s.available.fader);button('reset-scene','RESET',1404,117,165,40,a.resetScene,false,!!(s.available.balance||s.available.fader));ln(780,116,780,458,track,2);section('SOUND POSITION',805,143);box(993,148,340,270,card,track);box(1030,165,127,83,plate,track);box(1170,165,127,83,plate,track);box(1030,320,127,83,plate,track);box(1170,320,127,83,plate,track);ln(1163,151,1163,415,dim);ln(998,283,1328,283,dim);if(s.available.balance&&s.available.fader)r.circle(x(1163+s.scene.balance*12),283-s.scene.fader*10,12,red);else txt('Scene controls unavailable',1163,449,21,dim,{align:'center'});
 }else if(s.tab==='Surround'){
  header('SURROUND');section(R('РЕЖИМ','MODE'),28,139);button('surround',s.surround?'ON':'OFF',28,160,260,65,a.toggleSurround,s.surround,!!s.available.surround);txt(s.available.surround?R('Штатная настройка','Native control'):R('Аудиосистема не поддерживает','Audio system unavailable'),28,265,24,dim);ln(500,116,500,458,track,2);section('LEVEL',530,139);const v=s.surroundLevel,enabled=!!s.available.surroundLevel;txt(enabled?signed(v):'--',1050,224,70,white,{align:'center',font:'num'});const left=600,right=1470,mid=(left+right)/2;box(left,300,right-left,14,track);for(let i=-2;i<=2;i++){let px=mid+i*(right-left)/4;ln(px,326,px,338,dim,2);txt(signed(i),px,365,22,dim,{align:'center'});}if(enabled){let pos=mid+v*(right-left)/4;rect(Math.min(mid,pos),300,Math.max(1,Math.abs(pos-mid)),14,blue);box(pos-10,290,20,34,white);let t=hit('slider-surroundLevel',left-22,265,right-left+44,100,()=>a.toggleEdit('surroundLevel'));t.touch=(phase,tx)=>a.edit('surroundLevel',Math.max(-2,Math.min(2,Math.round(((tx-x(left))/dx(right-left))*4-2))));if(s.editing==='surroundLevel')t.turn=d=>a.edit('surroundLevel',v+d);}
 }else if(s.tab==='M Spectrum'){
  header('M SPECTRUM');require('./m-spectrum/page').drawPerformance(r,s,{x,dx,txt,box,ln,hit,button,track,white,dim,light});
 }else if(s.tab==='Lyrics'){
  header(R('ТЕКСТ ПЕСНИ','LYRICS'));require('./m-lyrics/view').draw(r,s,{x,dx,txt,raw,box,ln,track,white,dim,light});
 }else if(s.tab==='About'){
  header('EQ DSP BMW M');section(R('M PERFORMANCE','M PERFORMANCE'),28,147);txt('ID7 / ID8 · 0.0.54',28,210,39,white,{font:'bold'});txt(R('Штатные параметры аудиосистемы','Native audio settings'),28,252,23,dim);ln(720,116,720,456,track,2);box(754,124,810,321,plate,track);txt(R('ПОСТОЯННОЕ РАЗВИТИЕ','CONTINUOUS DEVELOPMENT'),788,173,25,white,{font:'bold'});txt(R('Центральный экран · приборка · аудио','Center display · cluster · audio'),788,218,23,dim);txt(R('Нет неподтверждённых аудиоданных','No fabricated audio data'),788,270,22,light);txt(R('О приложении','About'),788,390,24,dim);
 }else{
  header('SETTINGS');section('AUDIO TYPE',28,133);button('audio-stereo','STEREO',28,145,250,47,()=>a.audioType('stereo'),s.audioType==='stereo');button('audio-harman','HARMAN KARDON',290,145,310,47,()=>a.audioType('harman'),s.audioType==='harman');section('LANGUAGE',900,133);button('language-ru','Русский',900,145,295,47,()=>a.language('ru'),s.language==='ru');button('language-en','English',1210,145,350,47,()=>a.language('en'),s.language==='en');
  function check(key,label,xx,w,cap){box(xx,208,w,62,card,track);box(xx+10,221,36,36,s[key]===true?blue:track);if(s[key]===true){ln(xx+17,238,xx+24,246,sk.bg,3);ln(xx+24,246,xx+38,230,sk.bg,3);}txt(label,xx+60,231,20,white,{font:'bold'});if(cap)txt(cap,xx+60,256,17,dim);hit(key,xx,208,w,62,()=>a.spectrumPref(key));}
  check('spectrumCenter',R('Визуализатор на центральном экране','Center display visualizer'),28,750,R('Отдельная вкладка','Separate tab'));check('spectrumCluster',R('Виджет на приборной панели','Instrument cluster widget'),798,762,R('Вывод недоступен','Output unavailable'));
  section('APPEARANCE',28,300);Object.keys(Appearance.skins).forEach((id,i)=>{const xx=28+i*516,t=Appearance.skin(id),on=s.skin===id;box(xx,314,496,120,t.panel,on?blue:track);Motorsport.mark(r,x(xx+24),338,24);txt(t.name,xx+100,371,27,t.text,{font:'bold'});if(on)txt('✓',xx+458,369,28,t.accent,{align:'right'});rect(xx+15,424,466,3,on?t.accent:t.track);hit('skin-'+id,xx,314,496,120,()=>a.skin(id));});
 }
 rect(18,470,1564,27,plate);txt(s.status,28,490,20,s.error?'#ffa955':dim);s.targets=targets;r.targets=targets;G.frame(r,Object.assign({},theme,{bg:sk.bg,accent:sk.accent,sel:sk.select,selText:sk.text,dim:sk.dim}),tabs.map(T),sel,[]);
}
module.exports={draw,tickAt,levelAt};
