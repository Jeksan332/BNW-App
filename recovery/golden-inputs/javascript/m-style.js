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
module.exports={mark,rail,colors};
