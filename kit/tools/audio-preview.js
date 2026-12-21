'use strict';
// Local browser preview only. Never connects to a vehicle.
const fs=require('fs'),path=require('path'),http=require('http');
const {headUnit}=require('./hu-stub');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'preview/audio');
fs.mkdirSync(out,{recursive:true});
let png;
const hu=headUnit(path.join(root,'dist/getproger_eq_config'),{dataDir:out,sets:{renderer:'software'},image:async(n,cv)=>{png=Buffer.isBuffer(cv)?cv:cv.png();}});
const values={2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0,10:0,11:0,12:0};
hu.ctx.signals={async proxy(iface){if(!iface.endsWith('CommandControl'))throw Error('Not simulated');return {};},async on(){},async call(p,m,a){
 if(m==='getListSystemProperties')return {amError:'E_OK',listSystemProperties:[]};
 if(m==='getListMainSinks')return {amError:'E_OK',listMainSinks:[{sinkID:1,name:'MainSink',volume:25}]};
 if(m==='getListMainSinkSoundProperties')return {amError:'E_OK',listSoundProperties:Object.keys(values).map(k=>({type:+k,value:values[k]}))};
 if(m==='setMainSinkSoundProperty'&&a.sinkID===1){const {type,value}=a.soundProperty;if(!(type in values)||!Number.isInteger(value)||Math.abs(value)>10)throw Error('Invalid simulated value');values[type]=value;return {amError:'E_OK'};}
 throw Error('Unsupported simulation method');
}};
let lastCanvas;const makeCanvas=hu.ctx.canvas;hu.ctx.canvas=(...args)=>(lastCanvas=makeCanvas(...args));
hu.start();
const page=Buffer.from(`<!doctype html><meta charset="utf-8"><title>CHIPZZZ — локальный предпросмотр</title><style>body{margin:0;background:#080b10;color:#ddd;font:16px sans-serif}header{padding:14px}img{width:100%;touch-action:none}button{padding:10px;margin:4px}</style><header>СИМУЛЯЦИЯ • Без подключения к машине • Звук не обрабатывается <button onclick="send('/scroll?d=-250')">Пресеты ↑</button><button onclick="send('/scroll?d=250')">Пресеты ↓</button></header><img id="screen" alt="Интерфейс эквалайзера"><script>const img=document.querySelector('img');async function send(u){await fetch(u,{method:'POST'});}setInterval(()=>{img.src='/frame?t='+Date.now()},350);img.onpointerdown=e=>{img.setPointerCapture(e.pointerId);point(e,1)};img.onpointermove=e=>{if(e.buttons)point(e,2)};img.onpointerup=e=>point(e,3);function point(e,p){let r=img.getBoundingClientRect();send('/touch?p='+p+'&x='+((e.clientX-r.left)*1600/r.width)+'&y='+((e.clientY-r.top)*520/r.height));}</script>`);
let captured=null,busy=false;
setInterval(async()=>{if(busy)return;busy=true;try{await hu.loopFn();}catch(e){console.error(e.message);}finally{busy=false;}},150);
http.createServer((req,res)=>{
 if(!['127.0.0.1:8077','localhost:8077'].includes(req.headers.host)){res.writeHead(403);return res.end();}
 res.setHeader('Cache-Control','no-store');const u=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page);}
 if(req.method==='GET'&&u.pathname==='/frame'){res.setHeader('Content-Type','image/png');return png?res.end(png):(res.writeHead(503),res.end());}
 if(req.method==='POST'){
  if(req.headers.origin&&!['http://127.0.0.1:8077','http://localhost:8077'].includes(req.headers.origin)){res.writeHead(403);return res.end();}
  if(u.pathname==='/scroll'){const d=Number(u.searchParams.get('d'));if(Number.isFinite(d)&&Math.abs(d)<=250)hu.ctx.display.onScroll?.(d);}
  if(u.pathname==='/touch'){const x=+u.searchParams.get('x'),y=+u.searchParams.get('y'),p=+u.searchParams.get('p');if(Number.isFinite(x)&&Number.isFinite(y)&&[1,2,3].includes(p)){
   const hit=t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h;
   if(p===1)captured=(hu.display.pageTargets||[]).find(hit)||null;
   if(captured?.touch)captured.touch(p,x,y);
   else if(p===3){const tab=((lastCanvas&&lastCanvas.tabRects)||hu.display.tabs||[]).find(hit);if(tab)hu.display.onTab?.(tab.i);else if(captured&&hit(captured))captured.run();}
   if(p===3)captured=null;
  }}return res.end('OK');
 }res.writeHead(404);res.end();
}).listen(8077,'127.0.0.1',()=>console.log('Audio preview http://127.0.0.1:8077'));
