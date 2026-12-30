'use strict';
// OFFLINE adapter contract for a future licensed ClusterRender client. Nothing imports it in the EQ app.
// Constructor doesn't connect/create timers/claim surfaces. A separate verified host must call tick
// with current observations, and stop on background, warning, motion, selection loss or connection loss.
const P=require('./page');const W=440,H=164;
function pixels(db){const b=Buffer.alloc(W*H*4);P.bars((x,y,w,h,c)=>{
  const rgb=parseInt(c.substring(1),16);for(let yy=y;yy<Math.min(H,y+h);yy++)for(let xx=x;xx<Math.min(W,x+w);xx++){
    const off=(yy*W+xx)*4;b[off]=rgb>>16;b[off+1]=(rgb>>8)&255;b[off+2]=rgb&255;b[off+3]=255;}
},8,6,W-16,H-12,db);return b;}
function create(client){
  let layer=0,last=null;function stop(){const old=layer;layer=0;last=null;if(old){try{client.drop(old);}catch(_){}}}
  return {stop,tick:(g,f,t)=>{
    if(!g||g.backend!=='ID8'||(g.layout!==4&&g.layout!==5)||g.parked!==true||g.widgetSelected!==true||g.enabled!==true||
      g.warningsClear!==true||g.connected!==true||!Number.isFinite(t)||!Number.isFinite(g.observedAt)||t<g.observedAt||
      t-g.observedAt>250||!f||!Array.isArray(f.db)||f.db.length!==24||!f.db.every(v=>Number.isFinite(v)&&v>=-72&&v<=0)||
      !Number.isFinite(f.at)||t<f.at||t-f.at>350||(last!==null&&t<last)){stop();return false;}
    if(last!==null&&t-last<100)return true;
    try{if(!layer)layer=client.image({target:'widget',klass:'content',x:900,y:310,w:W,h:H,iw:W,ih:H,fps:10,remember:false});
      if(!layer||!client.pixels(layer,null,pixels(f.db))){stop();return false;}last=t;return true;}catch(_){stop();return false;}
  }};
}
module.exports={create,pixels};
