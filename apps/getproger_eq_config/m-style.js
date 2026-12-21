'use strict';
// App-drawn motif based on the 2020 flat M mark described by BMW M.
// Display RGB approximations, not an official brand-master asset.
// https://www.bmw-m.com/en/topics/magazine-article-pool/die-geschichte-des-bmw-m-logos.html.html
const colors=['#81c4ff','#16588e','#e7222e'];
function mark(r,x,y,h){
    const k=h/32;
    // Narrow horizontal rows preserve the italic silhouette on both renderers.
    for(let row=0;row<32;row++){
        const slant=(31-row)*0.46;
        colors.forEach((c,i)=>r.fillRect(x+(slant+i*13)*k,y+row*k,11*k,k+0.2,c));
    }
    const px=x+46*k;
    r.line(px,y+32*k,px+14*k,y,6*k,'#ffffff');
    r.line(px+14*k,y,px+19*k,y+25*k,6*k,'#ffffff');
    r.line(px+19*k,y+25*k,px+43*k,y,6*k,'#ffffff');
    r.line(px+43*k,y,px+29*k,y+32*k,6*k,'#ffffff');
}
function rail(r,x,y,w){
    colors.forEach((c,i)=>r.fillRect(x+i*27,y,25,3,c));
    r.line(x+91,y+1,x+w,y+1,1,'#515964');
}
// Draw with the kit primitives so RHMI fallback and Renderer share the layout.
function backdrop(r,t) {
    r.clear(t.bg);
    if(!r.quad||!r.gradientRect){r.fillRect(0,40,1600,480,t.panel);return;}
    const m=t.style==='neon';
    r.gradientRect(0,36,1600,484,m?[[0,'#001333'],[0.43,'#004dcc'],[1,'#001c52']]:[[0,t.bg],[0.55,t.active],[1,t.bg]]);
    function band(x,w,c){r.quad([[x,36],[x+w,36],[x+w-285,520],[x-285,520]],c);}
    band(-10,520,m?'#041530':t.bg);
    band(735,320,m?'#002157':t.panel);
    band(1055,225,m?'#0058db':t.active);
    band(1280,270,m?'#002a69':t.panel);
    band(1550,58,m?'#0066ad':t.accent);
    band(1608,37,m?'#0645bd':t.active);
    band(1645,45,m?'#ac004a':t.select);
    band(1690,285,m?'#001943':t.bg);
}
module.exports={mark,rail,colors,backdrop};
