'use strict';
// Loaded only when the optional tab is selected, never by app startup. No timers or device API.
const E=require('./display-envelope');
const palette=['#1265ff','#227dff','#399aff','#51b7f4','#74c8cf','#a6d9a1','#d8df6e','#ffda43','#ffbd32','#ff982f','#ff7430','#fc4b39','#f52e3e','#e21c33'];
function bars(fill,x,y,w,h,db){
  const step=w/24,rows=palette.length,dy=h/rows;
  const bw=Math.max(1,Math.floor(step-3)),bh=Math.max(1,Math.floor(dy-1));
  for(let j=0;j<24;j++){
    const n=db?Math.round(rows*Math.max(0,Math.min(1,(db[j]+72)/72))):0;
    const bx=Math.floor(x+j*step);
    for(let k=0;k<n;k++)fill(bx,Math.floor(y+h-(k+1)*dy),bw,bh,palette[k]);
  }
}
const sessions=new WeakMap();
function draw(r,s,target){
  const ru=s.language!=='en';const p=sessions.get(s)||{compact:false,env:E.create(),source:null,clock:null};sessions.set(s,p);
  // A verified future owner/provider supplies BOTH a frame reader and the matching
  // monotonic clock. Missing/invalid/stale data means no spectrum, not a guessed one.
  let frame=null;
  if(s.spectrumCenter===true&&typeof s.mSpectrumRead==='function'&&typeof s.mSpectrumNow==='function'){
    if(p.source!==s.mSpectrumRead||p.clock!==s.mSpectrumNow){p.env=E.create();p.source=s.mSpectrumRead;p.clock=s.mSpectrumNow;}
    try{const f=s.mSpectrumRead();frame=p.env.update(f,s.mSpectrumNow());}catch(_){p.env.clear();}
  }else p.env.clear();
  const txt=(a,b,x,y,z,c,o)=>r.text(ru?a:b,x,y,z,c,o);
  const fg='#eff3fa',sub='#a5afbe',line='#3a4656',plate='#0d1219',mid={align:'center'},left=72,top=153;
  r.fillRect(54,63,1492,388,plate);
  r.fillRect(72,81,6,42,'#2283ff');r.fillRect(80,81,3,42,'#5547a7');r.fillRect(85,81,3,42,'#e42944');
  r.text('M SPECTRUM',104,113,36,fg);
  txt('АНАЛИЗАТОР СПЕКТРА','SPECTRUM ANALYZER',398,109,17,sub);
  const right=1136, plotW=1004;p.compact&&(r.roundRect(185,171,770,182,16,'#181f28'));
  const x=p.compact?222:left+58,y=p.compact?192:top+22,w=p.compact?695:plotW,h=p.compact?128:171;
  for(let k=0;k<=3;k++){const y1=y+h*k/3;r.line(x,y1,x+w,y1,1,line);}
  if(frame){bars((X,Y,W,H,C)=>r.fillRect(X,Y,W,H,C),x,y,w,h,frame.db);}
  else {r.roundRect(x+w/2-160,y+h/2-24,320,46,8,plate);txt('Нет аудиоданных','No audio data',x+w/2,y+h/2+6,21,sub,mid);}
  ['31','125','500','2k','8k','16k Hz'].forEach((v,i)=>{const hz=[31.25,125,500,2000,8000,16000][i];r.text(v,x+w*Math.log(hz/31.25)/Math.log(512),y+h+26,15,sub,mid);});
  r.line(1162,145,1162,420,1,line);
  txt('ВИД','VIEW',1190,166,17,sub);
  function opt(id,label,english,oy,on){r.roundRect(1188,oy,330,55,7,on?'#233249':'#161d27');if(on)r.fillRect(1188,oy,4,55,'#339cff');
    txt(label,english,1208,oy+35,22,fg);target('msp-'+id,1188,oy,330,55,()=>{p.compact=id==='cluster';});}
  opt('head','Центральный экран','Center display',190,!p.compact);opt('cluster','Макет приборки','Cluster preview',255,p.compact);
  txt('Вывод в авто отключён','Car output is off',1190,353,17,sub);
  txt('Только предпросмотр','Preview only',1190,380,17,sub);
  if(!frame)txt('Для спектра нужен поток звука. Название трека и громкость его не заменяют.','Spectrum requires audio samples. Track title and volume are not a signal.',left+18,423,19,sub);
  else txt('Вход: PCM / плавное затухание','Source: PCM / peak decay',left+18,423,19,fg);
}
module.exports={draw,bars,palette};
