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
function readFrame(s){
  const p=sessions.get(s)||{compact:false,env:E.create(),source:null,clock:null};sessions.set(s,p);
  let frame=null;
  if(s.spectrumCenter===true&&typeof s.mSpectrumRead==='function'&&typeof s.mSpectrumNow==='function'){
    if(p.source!==s.mSpectrumRead||p.clock!==s.mSpectrumNow){p.env=E.create();p.source=s.mSpectrumRead;p.clock=s.mSpectrumNow;}
    try{frame=p.env.update(s.mSpectrumRead(),s.mSpectrumNow());}catch(_){p.env.clear();}
  }else p.env.clear();
  return frame;
}
// Silent, decorative animation. Never returned by readFrame or routed to a car widget.
function demoBands(ms){
  const t=(Number.isFinite(ms)?ms:0)/1000;
  return Array.from({length:24},(_,j)=>{
    const a=0.5+0.5*Math.sin(t*5.2-j*0.52),b=0.5+0.5*Math.sin(t*3.1+j*0.83),c=0.5+0.5*Math.sin(t*8.6+j*1.7);
    return -72+72*Math.min(0.98,0.12+0.43*a+0.27*b+0.16*c);
  });
}
function displayBands(s,frame,ms){return frame?{db:frame.db,demo:false}:s.spectrumCenter===true?{db:demoBands(ms),demo:true}:null;}
function draw(r,s,target){
  const ru=s.language!=='en';const frame=readFrame(s),p=sessions.get(s),visual=displayBands(s,frame,Date.now());
  const txt=(a,b,x,y,z,c,o)=>r.text(ru?a:b,x,y,z,c,o);
  const fg='#eff3fa',sub='#a5afbe',line='#3a4656',plate='#0d1219',mid={align:'center'},left=72,top=153;
  r.fillRect(54,63,1492,388,plate);
  r.fillRect(72,81,6,42,'#2283ff');r.fillRect(80,81,3,42,'#5547a7');r.fillRect(85,81,3,42,'#e42944');
  r.text('M SPECTRUM',104,113,36,fg);
  txt(visual&&visual.demo?'ДЕМО-ВИЗУАЛИЗАТОР':'АНАЛИЗАТОР СПЕКТРА',visual&&visual.demo?'DEMO VISUALIZER':'SPECTRUM ANALYZER',398,109,17,sub);
  const right=1136, plotW=1004;p.compact&&(r.roundRect(185,171,770,182,16,'#181f28'));
  const x=p.compact?222:left+58,y=p.compact?192:top+22,w=p.compact?695:plotW,h=p.compact?128:171;
  for(let k=0;k<=3;k++){const y1=y+h*k/3;r.line(x,y1,x+w,y1,1,line);}
  if(visual){bars((X,Y,W,H,C)=>r.fillRect(X,Y,W,H,C),x,y,w,h,visual.db);}
  else {r.roundRect(x+w/2-160,y+h/2-24,320,46,8,plate);txt('Нет аудиоданных','No audio data',x+w/2,y+h/2+6,21,sub,mid);}
  ['31','125','500','2k','8k','16k Hz'].forEach((v,i)=>{const hz=[31.25,125,500,2000,8000,16000][i];r.text(v,x+w*Math.log(hz/31.25)/Math.log(512),y+h+26,15,sub,mid);});
  r.line(1162,145,1162,420,1,line);
  txt('ВИД','VIEW',1190,166,17,sub);
  function opt(id,label,english,oy,on){r.roundRect(1188,oy,330,55,7,on?'#233249':'#161d27');if(on)r.fillRect(1188,oy,4,55,'#339cff');
    txt(label,english,1208,oy+35,22,fg);target('msp-'+id,1188,oy,330,55,()=>{p.compact=id==='cluster';});}
  opt('head','Центральный экран','Center display',190,!p.compact);opt('cluster','Макет приборки','Cluster preview',255,p.compact);
  txt('Вывод в авто отключён','Car output is off',1190,353,17,sub);
  txt('Только предпросмотр','Preview only',1190,380,17,sub);
  if(!frame)txt('ДЕМО - анимация без аудиоданных','DEMO - animation, no audio signal',left+18,423,19,sub);
  else txt('Вход: PCM / плавное затухание','Source: PCM / peak decay',left+18,423,19,fg);
}
function drawPerformance(r,s,q){
  const R=(a,b)=>s.language==='en'?b:a,frame=readFrame(s),p=sessions.get(s),visual=displayBands(s,frame,Date.now());
  q.box(26,118,1117,320,'#101820',q.track);q.txt(visual&&visual.demo?R('ДЕМО-ВИЗУАЛИЗАТОР','DEMO VISUALIZER'):R('АНАЛИЗАТОР СПЕКТРА','SPECTRUM ANALYZER'),46,151,23,q.white,{font:'bold'});
  const x=p.compact?170:85,y=176,w=p.compact?820:1000,h=p.compact?150:205;
  for(let i=0;i<5;i++)q.ln(x,y+h*i/4,x+w,y+h*i/4,q.track,1);
  if(visual)bars((a,b,c,d,e)=>r.fillRect(q.x(a),b,q.dx(c),d,e),x,y,w,h,visual.db);
  else{q.box(x+w/2-170,y+h/2-23,340,46,'#17242f',q.track);q.txt(R('Нет аудиоданных','No audio data'),x+w/2,y+h/2+8,24,q.dim,{align:'center'});}
  [31.25,125,500,2000,8000,16000].forEach((hz,i)=>q.txt(['31','125','500','2k','8k','16k Hz'][i],x+w*Math.log(hz/31.25)/Math.log(512),y+h+26,18,q.dim,{align:'center'}));
  q.box(1160,118,410,320,'#101820',q.track);q.txt(R('ВЫВОД','OUTPUT'),1180,151,23,q.white,{font:'bold'});
  q.button('msp-head',R('Центральный экран','Center display'),1180,170,370,53,()=>{p.compact=false;},!p.compact);
  q.button('msp-cluster',R('Макет приборки','Cluster preview'),1180,237,370,53,()=>{p.compact=true;},p.compact);
  q.txt(R('Вывод в авто отключён','Car output is off'),1180,342,21,q.dim);q.txt(R('Только предпросмотр','Preview only'),1180,378,21,q.dim);
  q.txt(frame?R('Вход: PCM / плавное затухание','Source: PCM / peak decay'):R('ДЕМО - анимация без аудиоданных','DEMO - animation, no audio signal'),46,464,19,q.dim);
}
module.exports={draw,drawPerformance,readFrame,bars,palette,demoBands,displayBands};
