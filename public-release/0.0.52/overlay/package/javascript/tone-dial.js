'use strict';
// View-only, no native audio or lifecycle API. Tone values are documented -10..10 steps.
const START=-130, END=130;
const clamp=n=>Math.max(-10,Math.min(10,Math.round(n)));
function angleValue(dx,dy){if(!Number.isFinite(dx)||!Number.isFinite(dy))return null;if(Math.sqrt(dx*dx+dy*dy)<12)return null;const angle=Math.atan2(dx,-dy)*180/Math.PI; if(angle<START||angle>END)return null;return clamp(angle/13);}
// Relative vertical drag prevents accidental full-scale jumps if the finger leaves the arc.
function gesture(read,change,select,radius){let held=null;return (phase,x,y,cx,cy)=>{
 if(phase===1){const value=read();if(!Number.isFinite(value)||!Number.isFinite(x)||!Number.isFinite(y))return;held={x,y,value,last:value,moved:false};select();return;}
 if(!held||!Number.isFinite(x)||!Number.isFinite(y))return;
 const dx=x-held.x,dy=y-held.y;if(Math.abs(dx)+Math.abs(dy)>5)held.moved=true;
 let next=held.last;
 if(held.moved)next=clamp(held.value-dy/Math.max(4,radius/8));
 else if(phase===3&&Math.hypot(x-cx,y-cy)>=radius*.65){const t=angleValue(x-cx,y-cy);if(t!==null)next=t;}
 if(next!==held.last){held.last=next;change(next);}if(phase===3)held=null;
};}
function draw(r,skin,opt){const {cx,cy,radius,label,value,enabled,edit,readOnly,text}=opt;const R=radius; const color=enabled?skin.bright:skin.dim;
 r.circle(cx,cy,R*.91,skin.track);r.circle(cx,cy,R*.78,skin.panel);r.circle(cx,cy,R*.70,skin.button);
 r.arc(cx,cy,R*.91,R,START,END,skin.track);
 for(let t=-10;t<=10;t++){const a=t*13*Math.PI/180;const r0=R*1.04,r1=R*(t%5===0?1.13:1.08);r.line(cx+Math.sin(a)*r0,cy-Math.cos(a)*r0,cx+Math.sin(a)*r1,cy-Math.cos(a)*r1,t%5===0?2:1,skin.dim);}
 if(!readOnly&&enabled&&Number.isFinite(value)){
  const a=clamp(value)*13; if(a!==0)r.arc(cx,cy,R*.91,R,Math.min(0,a),Math.max(0,a),a<0?skin.accent:skin.select,{round:true});
  const p=a*Math.PI/180;r.circle(cx+Math.sin(p)*R*.955,cy-Math.cos(p)*R*.955,Math.max(3,R*.055),skin.bright);
 }
 if(edit)r.arc(cx,cy,R*1.18,R*1.20,START,END,skin.accent);
 text(label,cx,cy-R*1.28,Math.max(14,R*.22),skin.dim,{align:'center'});
 const number=Number.isFinite(value)?(!readOnly&&value>0?'+':'')+String(value):'--';
 text(number,cx,cy+R*.15,Math.max(25,R*.50),color,{align:'center'});
 if(opt.note)text(opt.note,cx,cy+R*1.36,Math.max(13,R*.16),skin.dim,{align:'center'});
}
module.exports={draw,gesture,angleValue,clamp};
