'use strict';
// OFFLINE adapter contract for a future licensed ClusterRender client. Nothing imports it in the EQ app.
// Constructor doesn't connect/create timers/claim surfaces. A separate verified host must call tick
// with current observations, and stop on background, warning, motion, selection loss or connection loss.
const P=require('./page'),E=require('./display-envelope');const W=440,H=164;
// A fresh owned output buffer on every frame (the client may keep it).
// Fill complete RGBA pixels a row at a time; honor host byte order.
const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const colors=Object.create(null);
for(const c of P.palette){
  const rgb=parseInt(c.substring(1),16),r=rgb>>16,g=(rgb>>8)&255,b=rgb&255;
  colors[c]=little?(r|(g<<8)|(b<<16)|(255<<24)):((r<<24)|(g<<16)|(b<<8)|255);
}
function pixels(db){const b=Buffer.alloc(W*H*4);
  const rgba=new Uint32Array(b.buffer,b.byteOffset,b.byteLength/4);
  P.bars((x,y,w,h,c)=>{
    const color=colors[c];
    for(let yy=y;yy<Math.min(H,y+h);yy++)rgba.fill(color,yy*W+x,yy*W+Math.min(W,x+w));
  },8,6,W-16,H-12,db);
  return b;
}
function create(client){
  const env=E.create();let layer=0,last=null;function stop(){const old=layer;layer=0;last=null;env.clear();if(old){try{client.drop(old);}catch(_){}}}
  return {stop,tick:(g,f,t)=>{
    if(!g||g.backend!=='ID8'||(g.layout!==4&&g.layout!==5)||g.parked!==true||g.widgetSelected!==true||g.enabled!==true||
      g.warningsClear!==true||g.connected!==true||!Number.isFinite(t)||!Number.isFinite(g.observedAt)||t<g.observedAt||
      t-g.observedAt>250||(last!==null&&t<last)){stop();return false;}
    // Validate every incoming tick, even if the 10Hz output limiter suppresses its frame.
    let display;try{display=env.update(f,t);}catch(_){stop();return false;}
    if(!display){stop();return false;}
    if(last!==null&&t-last<100)return true;
    try{if(!layer)layer=client.image({target:'widget',klass:'content',x:900,y:310,w:W,h:H,iw:W,ih:H,fps:10,remember:false});
      if(!layer||!client.pixels(layer,null,pixels(display.db))){stop();return false;}last=t;return true;}catch(_){stop();return false;}
  }};
}
module.exports={create,pixels};
