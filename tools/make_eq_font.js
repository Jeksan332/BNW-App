'use strict';
// Original wide display lettering for the EQ. Coordinates use a 56-unit cap height.
// Bake once on the PC with Node. The HU receives only a compressed alpha atlas.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const letters={};
function glyph(chars,w,draw,top=0,H=56){
    const paths=[],h=H;
    function poly(...coords){paths.push(Array.from({length:coords.length/2},(_,i)=>[coords[i*2],coords[i*2+1]+top]));}
    function box(x,y,a,b){poly(x,y,a,y,a,b,x,b);}
    function line(x,y,a,b,t=9){
        const k=t/2/Math.hypot(a-x,b-y),dx=(b-y)*k,dy=(x-a)*k;
        poly(x+dx,y+dy,a+dx,b+dy,a-dx,b-dy,x-dx,y-dy);
    }
    function bar(y,l=0,r=w){box(l,y,r,y+8.5);}
    function stem(x=0,start=0,end=h){box(x,start,x+9.5,end);}
    // Outline a smooth centreline. Each [cx,cy,x,y] segment is quadratic.
    function curve(...segments){
        const pts=[segments.shift()];
        for(const v of segments){
            if(v.length===2){pts.push(v);continue;}
            const [x,y]=pts[pts.length-1], [cx,cy,a,b]=v;
            for(let i=1;i<=12;i++){
                const t=i/12,u=1-t;
                pts.push([x*u*u+2*cx*u*t+a*t*t,y*u*u+2*cy*u*t+b*t*t]);
            }
        }
        const side=sign=>pts.map(([x,y],i)=>{
            const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
            const k=sign/Math.hypot(b[0]-a[0],b[1]-a[1]);
            return [x+4.8*(b[1]-a[1])*k,y-4.25*(b[0]-a[0])*k+top];
        });
        paths.push(side(1).concat(side(-1).reverse()));
    }
    function oval(l=0,t=0,r=w,b=h){
        const x=l+4.8,a=r-4.8,y=t+4.25,c=b-4.25,m=(x+a)/2,cy=(y+c)/2;
        const rx=(a-x)*0.32,ry=(c-y)*0.38;
        curve([m+2,y],[x+rx,y],[x,y,x,y+ry],[x,c-ry],[x,c,x+rx,c],
            [a-rx,c],[a,c,a,c-ry],[a,y+ry],[a,y,a-rx,y],[m-2,y]);
    }
    const mid=h/2;
    draw({w,h,m:w/2,mid,bar,stem,box,poly,line,curve,oval});
    for(const ch of chars)letters[ch]={w,paths};
}
const lower=(chars,w,fn)=>glyph(chars,w,fn,15,41);
function both(up,low,w,fn){glyph(up,w,fn);lower(low,Math.round(w*0.88),fn);}
both('OО','oо',66,({oval})=>oval());
both('CС','cс',60,({curve,w,h,mid})=>curve([w-1,6],[w-11,4.2,w/2,4.2],[4.8,4.2,4.8,mid],[4.8,h-4.2,w/2,h-4.2],[w-10,h-4.2,w-1,h-6]));
both('EЕ','',58,({stem,bar,w,mid,h})=>{stem();bar(0);bar(mid-4,2,w-5);bar(h-8.5);});
both('F','',55,({stem,bar,w,mid})=>{stem();bar(0);bar(mid-3,0,w-4);});
both('Г','г',49,({stem,bar})=>{stem();bar(0);});
both('TТ','т',66,({stem,bar,m})=>{bar(0);stem(m-4.75);});
both('HН','н',62,({stem,bar,w,mid})=>{stem();stem(w-9.5);bar(mid-4.25);});
both('П','п',62,({stem,bar,w})=>{stem();stem(w-9.5);bar(0);});
both('L','',54,({bar,stem,h})=>{stem();bar(h-8.5);});
glyph('Il',10,({stem})=>stem());
both('AА','',73,({poly,bar})=>{poly(0,56,29,0,44,0,73,56,62,56,36.5,6,11,56);bar(33,17,56);});
both('V','v',70,({poly,w,h,m})=>poly(0,0,11,0,m,h-8,w-11,0,w,0,m+7,h,m-7,h));
both('Y','',67,({poly,w,h,m,stem})=>{poly(0,0,12,0,m,26,w-12,0,w,0,m+4,35,m-4,35);stem(m-4.75,30,h);});
both('У','уy',64,({poly,h,w,curve})=>{
    const d=h===41?h+13:h-4;
    poly(0,0,12,0,w*.64,h*.72,w*.54,h*.84);
    curve([w-5,0],[w*.48,d-8],[w*.41,d,11,d],[3,d]);
});
both('XХ','xх',64,({poly,w,h})=>{poly(0,0,13,0,w,h,w-13,h);poly(w-13,0,w,0,13,h,0,h);});
both('KК','kк',60,({stem,poly,mid,w,h})=>{
    stem();poly(7,mid-4,18,mid-4,w-14,0,w,0,27,mid,w,h,w-14,h,18,mid+4,7,mid+4);
});
both('Ж','ж',88,({poly,m,w,h,stem,mid})=>{
    stem(m-4.75);
    for(const x of [0,w]){const k=x? -1:1;
        poly(x,0,x+13*k,0,m-10*k,mid-4,m,mid-4,m,mid+4,m-10*k,mid+4,x+13*k,h,x,h,m-19*k,mid);}
});
both('МM','м',76,({stem,poly,m,w,h})=>{
    stem();stem(w-9.5);poly(4,0,15,0,m,h-15,w-15,0,w-4,0,m+4,h-4,m-4,h-4);
});
both('N','',65,({stem,poly,w,h})=>{stem();stem(w-9.5);poly(4,0,14,0,w-5,h-8,w-5,h,w-14,h,4,8);});
both('И','и',62,({stem,poly,w,h})=>{stem();stem(w-9.5);poly(4,h-9,w-13,0,w-5,0,w-5,8,13,h,4,h);});
both('Л','л',63,({stem,bar,poly,w,h})=>{bar(0,13);stem(w-9.5);poly(13,0,22.5,0,19,h-9,15,h,0,h,0,h-8.5,9,h-8.5);});
both('Д','д',73,({bar,stem,poly,w,h})=>{stem(w-16);bar(0,16,w-7);poly(16,0,26,0,20,h-6,10,h-6);bar(h-8.5);stem(0,h-7,h+10);stem(w-9.5,h-7,h+10);});
both('Ц','ц',66,({stem,bar,w,h})=>{stem();stem(w-16);bar(h-8.5);stem(w-9.5,h-7,h+10);});
both('Ш','ш',77,({stem,bar,w,m,h})=>{stem();stem(m-4.75);stem(w-9.5);bar(h-8.5);});
both('Щ','щ',83,({stem,bar,w,m,h})=>{stem();stem(m-8);stem(w-16);bar(h-8.5);stem(w-9.5,h-7,h+10);});
both('Ч','ч',59,({stem,curve,w,h})=>{stem(w-9.5);curve([4.8,0],[4.8,h*.28],[4.8,h*.58,17,h*.58],[w-5,h*.58]);});
both('З','з',55,({curve,w,h,mid,bar})=>{
    curve([1,6],[12,4,27,4],[w-6,4,w-6,mid*.57],[w-6,mid,w-22,mid],[11,mid]);
    curve([11,mid],[w-22,mid],[w-5,mid,w-5,mid*1.48],[w-5,h-4,26,h-4],[12,h-4,1,h-6]);
});
both('BВ','в',61,({stem,curve,w,h,mid})=>{
    stem();curve([5,4.25],[w-19,4.25],[w-6,4.25,w-6,mid*.56],[w-6,mid,w-19,mid],[5,mid]);
    curve([5,mid],[w-18,mid],[w-5,mid,w-5,mid*1.5],[w-5,h-4.25,w-18,h-4.25],[5,h-4.25]);
});
both('Б','',59,({stem,bar,curve,w,h})=>{
    stem();bar(0,0,w-3);curve([5,25],[w-19,25],[w-5,25,w-5,38],[w-5,h-4,w-19,h-4],[5,h-4]);
});
both('PР','',59,({stem,curve,w})=>{stem();curve([4,4.25],[w-20,4.25],[w-5,4.25,w-5,19],[w-5,34,w-20,34],[4,34]);});
both('R','',61,({stem,curve,w,poly})=>{stem();curve([5,4.25],[w-21,4.25],[w-7,4.25,w-7,18],[w-7,32,w-21,32],[5,32]);poly(25,34,38,34,w,56,w-14,56);});
both('Я','я',59,({stem,curve,w,h,poly})=>{stem(w-9.5);curve([w-4,4.25],[20,4.25],[6,4.25,6,h*.32],[6,h*.61,20,h*.61],[w-4,h*.61]);poly(0,h,22,h*.58,35,h*.58,14,h);});
both('D','',64,({stem,curve,w,mid,h})=>{stem();curve([5,4.25],[w-26,4.25],[w-5,4.25,w-5,mid],[w-5,h-4.25,w-26,h-4.25],[5,h-4.25]);});
both('U','',63,({curve,w,h})=>curve([4.8,0],[4.8,35],[4.8,h-4,w/2,h-4],[w-4.8,h-4,w-4.8,35],[w-4.8,0]));
both('S','s',59,({curve,w,h,mid})=>curve([w-3,6],[w-13,4,w/2,4],[5,4,5,mid*.54],[5,mid-1,w*.38,mid-1],[w*.63,mid+1],[w-5,mid+2,w-5,h-mid*.52],[w-5,h-4,w/2,h-4],[13,h-4,2,h-6]));
both('Z','z',61,({bar,poly,w,h})=>{bar(0);bar(h-8.5);poly(0,h-8,w-13,0,w,0,w,8,13,h,0,h);});
both('Ф','ф',76,({oval,stem,m,h})=>{oval(0,5,2*m,h-5);stem(m-4.75,-3,h+5);});
both('Э','э',58,({curve,bar,w,mid,h})=>{curve([1,6],[12,4,29,4],[w-5,4,w-5,mid],[w-5,h-4,29,h-4],[12,h-4,1,h-6]);bar(mid-4,16,w-5);});
both('Ю','ю',81,({stem,bar,oval,w,h,mid})=>{stem();bar(mid-4,4,26);oval(21,0,w,h);});
for(const [a,b,width] of [['Ь','ь',55],['Ъ','ъ',64],['Ы','ы',74]])both(a,b,width,({stem,curve,bar,w,h,mid})=>{
    const x=a==='Ъ'?12:0,r=a==='Ы'?w-18:w;
    stem(x);if(x)bar(0,0,x+6);if(a==='Ы')stem(w-9.5);
    curve([x+4,h*.44],[r-18,h*.44],[r-5,h*.44,r-5,h*.73],[r-5,h-4,r-18,h-4],[x+5,h-4]);
});
glyph('G',62,({curve,bar,w,h})=>{curve([w-2,6],[50,4,31,4],[5,4,5,28],[5,52,31,52],[w-5,52,w-5,45],[w-5,29]);bar(25,31,w);});
glyph('J',49,({curve})=>curve([1,50],[8,52,21,52],[44,52,44,34],[44,0]));
glyph('Q',66,({oval,line})=>{oval();line(42,38,64,59,8);});
both('W','w',91,({poly,m,w,h})=>poly(0,0,10,0,w*.26,h-10,m-6,0,m+6,0,w*.74,h-10,w-10,0,w,0,w*.74+6,h,w*.74-6,h,m,12,w*.26+6,h,w*.26-6,h));
lower('n',54,({stem,curve,w,h})=>{stem();curve([6,12],[26,4,40,4],[w-5,4,w-5,14],[w-5,h]);});
lower('u',54,({stem,curve,w,h})=>{stem(w-9.5);curve([5,0],[5,26],[5,h-4,14,h-4],[30,h-4,w-6,h-12]);});
lower('m',80,({stem,curve,h})=>{stem();for(const x of [0,35])curve([x+6,12],[x+21,4,x+31,4],[x+40,4,x+40,15],[x+40,h]);});
lower('t',49,({curve,bar,h})=>{bar(0);curve([13,-10],[13,h-11],[13,h-4,24,h-4],[37,h-4,47,h-6]);});
lower('aа',55,({curve,stem,h})=>{curve([2,6],[12,4,30,4],[50,4,50,12],[50,h]);curve([50,16],[22,19],[5,20,5,29],[5,37,15,37],[30,37,50,31]);});
lower('eе',55,({curve,w,h,bar})=>{curve([w-2,h-6],[39,37,27,37],[5,37,5,23],[5,17],[5,4,28,4],[w-5,4,w-5,15],[w-5,23]);bar(16.5,5,w);});
lower('pр',55,({stem,curve,w,h})=>{stem(0,0,h+17);curve([5,12],[22,4,35,4],[w-5,4,w-5,18],[w-5,24],[w-5,h-4,35,h-4],[5,h-4]);});
lower('r',40,({stem,curve})=>{stem();curve([5,12],[24,4,39,4]);});
lower('б',57,({curve,oval})=>{curve([5,20],[5,0],[5,-10,24,-10],[52,-12]);oval(0,5,57,41);});
lower('b',55,({stem,curve})=>{stem(0,-15,37);curve([5,10],[25,4,36,4],[50,4,50,21],[50,37,35,37],[1,37]);});
lower('d',55,({stem,curve})=>{stem(45.5,-15);curve([51,4],[21,4],[5,4,5,21],[5,37,19,37],[35,37,50,31]);});
lower('gq',55,({stem,curve})=>{stem(45.5,0,47);curve([51,4],[21,4],[5,4,5,21],[5,36,19,36],[35,36,50,30]);});
lower('h',54,({stem,curve})=>{stem(0,-15);curve([6,12],[26,4,40,4],[49,4,49,14],[49,41]);});
lower('i',10,({stem})=>{stem();stem(0,-15,-6);});
lower('j',24,({stem,curve})=>{stem(14,-15,-6);curve([19,0],[19,43],[19,54,1,54]);});
lower('f',41,({curve,bar})=>{bar(0);curve([13,41],[13,1],[13,-11,28,-11],[40,-11]);});
function accent(ch,base,dy,fn){const original=letters[base];glyph(ch,original.w,fn,dy);letters[ch].paths.unshift(...original.paths);}
accent('g','g',0,({curve})=>curve([50,46],[50,54,33,54],[8,54]));
accent('q','q',0,({stem})=>stem(45.5,43,58));
accent('k','k',0,({stem})=>stem(0,0,17));
for(const [ch,base,y] of [['Й','И',0],['й','и',15],['Ё','Е',0],['ё','е',15]]){
    accent(ch,base,y,({box,curve,m})=>{
        if(ch==='Й'||ch==='й')curve([m-13,-15],[m-13,-8,m-6,-8],[m+6,-8],[m+13,-8,m+13,-15]);
        else for(const i of [-10,10])box(m+i-5,-15,m+i+5,-6);
    });
}
glyph('0',57,({oval})=>oval());
glyph('1',34,({stem,poly})=>{stem(22);poly(0,9,23,0,28,0,28,8,0,19);});
glyph('2',54,({bar,curve})=>{curve([2,6],[14,4,29,4],[49,4,49,16],[49,25,35,28],[19,31],[5,34,5,44],[5,54]);bar(47.5);});
letters['3']=letters['З'];
glyph('4',59,({bar,stem,poly})=>{stem(38);bar(34,0,59);poly(0,34,32,0,43,0,42,5,10,40,0,40);});
glyph('5',54,({bar,stem,curve})=>{bar(0,1,53);stem(1,0,24);curve([1,25],[31,25],[49,25,49,38],[49,52,29,52],[14,52,1,50]);});
glyph('6',56,({oval,curve})=>{oval(0,21,56,56);curve([5,40],[5,24],[5,4,25,4],[41,4,53,6]);});
glyph('7',55,({poly,bar})=>{bar(0);poly(55,7,23,56,11,56,46,3,55,3);});
glyph('8',57,({oval})=>{oval(1,0,56,31);oval(0,23,57,56);});
glyph('9',56,({oval,curve})=>{oval(0,0,56,35);curve([51,16],[51,32],[51,52,31,52],[15,52,3,50]);});
glyph(' ',22,()=>{});
glyph('−-',35,({bar})=>bar(28));
glyph('—',63,({bar})=>bar(28));
glyph('–',46,({bar})=>bar(28));
glyph('+',40,({bar,stem})=>{bar(24);stem(15.25,8,49);});
glyph('/',37,({poly})=>poly(28,-2,37,-2,9,58,0,58));
glyph('.',10,({stem})=>stem(0,46));
glyph(',',12,({poly})=>poly(2,46,12,46,6,65,0,65));
glyph('·',10,({stem})=>stem(0,27,37));
glyph(':',10,({stem})=>{stem(0,17,27);stem(0,46);});
glyph('…',48,({stem})=>{for(let x=0;x<=38;x+=19)stem(x,46);});
glyph('?',52,({curve,stem})=>{curve([1,6],[15,4,29,4],[47,4,47,15],[47,22,32,26],[21,29,21,39]);stem(16,46);});
glyph('!',10,({stem})=>{stem(0,0,38);stem(0,46);});
glyph('✓',49,({line})=>{line(3,28,20,45);line(14,45,46,9);});

// Scanline supersampling keeps glyphs legible at the smallest control sizes.
function bake(size) {
    const ss=6,sy=size/78,sx=sy*(size<=24?0.86:0.985),atlasW=1024,glyphs={},seen=new Map(),cells=[];
    let x=2,y=2,high=0;
    for(const [ch,g] of Object.entries(letters)){
        const key=ch.codePointAt(0);
        if(seen.has(g)){glyphs[key]=seen.get(g);continue;}
        const pts=g.paths.flat(),t=pts.length?Math.floor(Math.min(...pts.map(p=>p[1]))*sy):0;
        const w=Math.ceil(g.w*sx)+2,h=pts.length?Math.ceil(Math.max(...pts.map(p=>p[1]))*sy)-t+1:0;
        if(x+w+2>=atlasW){x=2;y+=high+2;high=0;}
        const adv=(g.w+9)*sx;
        const metric=[x,y,h?w:0,h,4.5*sx-1,t-56*sy,adv];
        glyphs[key]=metric;seen.set(g,metric);
        if(h)cells.push({g,x,y,t,h,w});
        high=Math.max(high,h);x+=w+2;
    }
    const atlasH=y+high+2,alpha=Buffer.alloc(atlasW*atlasH);
    for(const cell of cells){
        const {g,x,y,t,h,w}=cell,mask=Buffer.alloc(w*h*ss*ss);
        for(const polygon of g.paths){
            const pts=polygon.map(([a,b])=>[(a*sx+1)*ss,(b*sy-t)*ss]);
            for(let j=0;j<h*ss;j++){
                const row=j+0.5,cuts=[];
                for(let k=0;k<pts.length;k++){
                    const [a,b]=pts[k],[c,d]=pts[(k+1)%pts.length];
                    if((b>row)!==(d>row))cuts.push(a+(row-b)*(c-a)/(d-b));
                }
                cuts.sort((a,b)=>a-b);
                const offset=j*w*ss;
                for(let k=0;k<cuts.length;k+=2)mask.fill(1,offset+Math.max(0,Math.round(cuts[k])),offset+Math.min(w*ss,Math.round(cuts[k+1])));
            }
        }
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            let n=0;
            for(let v=0;v<ss;v++)for(let u=0;u<ss;u++)n+=mask[(j*ss+v)*w*ss+i*ss+u];
            alpha[(j+y)*atlasW+x+i]=Math.round(255*n/(ss*ss));
        }
    }
    return {size,ascent:56*sy,descent:17*sy,atlasW,atlasH,glyphs,alpha:zlib.deflateSync(alpha,{level:9}).toString('base64')};
}
const sizes=[20,24,32,44,60].map(bake);
const cacheKey=crypto.createHash('sha256').update(JSON.stringify(sizes)).digest('hex').slice(0,12);
const dest=path.join(__dirname,'../kit/runtime/fonts/eqwide.json');
fs.writeFileSync(dest,JSON.stringify({family:'eqwide',source:'EQ Wide, original geometric lettering',cacheKey,sizes})+'\n');
console.log(cacheKey,fs.statSync(dest).size,'bytes',Object.keys(letters).length,'glyphs');
