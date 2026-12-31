'use strict';
// Mono/stereo, interleaved Float32 PCM (normalized samples). No audio acquisition.
const N=4096,COUNT=24,LO=31.25,HI=16000,TTL=350;
const edge=Array.from({length:COUNT+1},(_,i)=>LO*Math.pow(HI/LO,i/COUNT));
const window=new Float64Array(N),rev=new Uint16Array(N),cr=new Float64Array(N/2),ci=new Float64Array(N/2);
let winSum=0;
for(let i=0;i<N;i++){window[i]=.5-.5*Math.cos(2*Math.PI*i/N);winSum+=window[i];let n=i,r=0;for(let j=1;j<N;j*=2){r=2*r+(n&1);n>>=1;}rev[i]=r;if(i<N/2){cr[i]=Math.cos(-2*Math.PI*i/N);ci[i]=Math.sin(-2*Math.PI*i/N);}}
function transform(a,b){
  for(let size=2;size<=N;size*=2){const half=size/2, step=N/size;
    for(let i=0;i<N;i+=size)for(let j=0;j<half;j++){
      const k=i+j,h=k+half,z=j*step,r=cr[z]*a[h]-ci[z]*b[h],v=cr[z]*b[h]+ci[z]*a[h];
      a[h]=a[k]-r;b[h]=b[k]-v;a[k]+=r;b[k]+=v;
    }
  }
}
function create(){
  const re=new Float64Array(N),im=new Float64Array(N),power=new Float64Array(N/2);
  let frame=null,last=null;
  function reset(){frame=null;last=null;}
  function push(data,rate,channels,now){
    if(!(data instanceof Float32Array)||!(channels===1||channels===2)||data.length!==N*channels||
      [32000,44100,48000].indexOf(rate)<0||!Number.isFinite(now)||(last!==null&&now<last)){reset();return false;}
    power.fill(0);let clip=false;
    for(let ch=0;ch<channels;ch++){
      let mean=0;for(let i=0;i<N;i++){let v=data[i*channels+ch];if(!Number.isFinite(v)){reset();return false;}if(Math.abs(v)>=1)clip=true;v=Math.min(1,Math.max(-1,v));mean+=v;re[rev[i]]=v;}
      mean/=N;
      for(let i=0;i<N;i++){re[rev[i]]=(re[rev[i]]-mean)*window[i];im[rev[i]]=0;}
      transform(re,im);for(let k=1;k<N/2;k++)power[k]+=(re[k]*re[k]+im[k]*im[k])*4/(winSum*winSum*channels);
    }
    const bands=Array(COUNT).fill(0);let max=0,peak=0;
    for(let k=1,b=0;k<N/2;k++){const hz=k*rate/N;if(hz<LO)continue;while(b<COUNT&&hz>=edge[b+1])b++;if(b===COUNT)break;
      const p=power[k];if(p>max){max=p;peak=hz;}
      // dB conversion is monotonic. Keep the per-band maximum before conversion.
      if(p>bands[b])bands[b]=p;
    }
    for(let b=0;b<COUNT;b++)bands[b]=Math.max(-72,Math.min(0,10*Math.log(Math.max(bands[b],1e-12))/Math.LN10));
    frame={db:bands,clip,peakHz:max>1e-8?peak:null};last=now;return true;
  }
  function read(now){
    if(frame===null||!Number.isFinite(now)||now<last||now-last>TTL){reset();return null;}
    return {at:last,db:frame.db.slice(),clip:frame.clip,peakHz:frame.peakHz};
  }
  return {push,read,reset};
}
module.exports={create,N,COUNT,LO,HI,TTL,edge};
