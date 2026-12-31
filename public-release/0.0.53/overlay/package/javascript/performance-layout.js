'use strict';
// Only app-owned coordinates. No display/SDK/manifest modification. Fallback remains 1600x520.
function geometry(r){
  const p=r&&r.place;let l=0,w=1600,expanded=false;
  // Proven renderer surface: ID8 2880x960, app area y=76, width adjusted for native back column.
  // Default transform is retained, so hit targets are in the same logical coordinates as drawing.
  if(r.performanceExpand===true&&r.own===true&&r.chrome&&p&&p.full===true&&p.y===76&&p.x===0&&p.h===764&&p.w===2796&&Number.isFinite(p.scale)&&p.scale>=1&&p.scale<=2&&Number.isFinite(p.ox)&&Number.isFinite(p.oy)){
    const left=(84+16-p.ox)/p.scale,right=(p.w-18-p.ox)/p.scale,span=right-left;
    if(span>=1600&&span<=2400&&left>=-500&&right<=2100){l=left;w=span;expanded=true;}
  }
  return {left:l,width:w,expanded,x:v=>l+v*w/1600,dx:v=>v*w/1600};
}
module.exports={geometry};
