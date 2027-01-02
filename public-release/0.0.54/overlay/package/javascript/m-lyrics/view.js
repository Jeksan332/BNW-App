'use strict';
// No network, microphone, lyrics database, media rights assumption, or vehicle source binding.
// A future authorized provider can supply a validated, current, licensed line window.
function permitted(s){
  if(!s||typeof s.mLyricsRead!=='function'||typeof s.mLyricsNow!=='function')return null;
  try{const row=s.mLyricsRead(),now=s.mLyricsNow();
    if(!row||row.licensed!==true||row.stationary!==true||row.sourceVerified!==true||!Number.isFinite(now)||!Number.isFinite(row.at)||now<row.at||now-row.at>500||!row.trackId||row.trackId!==row.currentTrackId)return null;
    if(!Array.isArray(row.lines)||row.lines.length>3||!row.lines.every(v=>typeof v==='string'&&v.length<=120&&v.length>0))return null;
    if(typeof row.title!=='string'||row.title.length>100||typeof row.artist!=='string'||row.artist.length>100)return null;
    return row;
  }catch(_){return null;}
}
function draw(r,s,q){const R=(a,b)=>s.language==='en'?b:a,frame=permitted(s);
 q.box(26,118,420,332,'#15222d',q.track);q.txt('NOW PLAYING',48,158,24,q.white,{font:'bold'});q.box(48,177,376,125,'#243545',q.track);q.txt('AA / CP',236,252,30,q.light,{align:'center',font:'bold'});if(frame){q.raw(frame.title,48,341,24,q.white,{font:'bold'},370);q.raw(frame.artist,48,377,20,q.dim,{},370);}else{q.txt(R('Нет данных о треке','No track data'),48,341,24,q.white,{font:'bold'});q.txt('Android Auto / CarPlay',48,377,20,q.dim);}
 q.box(466,118,1104,332,'#111a22',q.track);q.txt(R('СИНХРОННЫЙ ТЕКСТ','SYNCED LYRICS'),492,158,24,q.white,{font:'bold'});
 if(frame){frame.lines.forEach((v,i)=>q.raw(v,1018,238+i*58,i===1?32:25,i===1?q.white:q.dim,{align:'center'},1000));}
 else{const status=s.mLyricsStatus;const title=status==='loading'?R('Синхронизация текста…','Syncing lyrics…'):status==='waiting'?R('Ожидание данных трека','Waiting for track data'):R('Текст песни пока недоступен','Lyrics not available yet');q.txt(title,1018,270,34,q.white,{align:'center',font:'bold'});q.txt(R('Нужны данные трека и разрешённый источник текста','Track metadata and a licensed lyrics source are required'),1018,320,22,q.dim,{align:'center'});q.txt(R('Отображение только на стоянке','Display only when stationary'),1018,380,21,q.dim,{align:'center'});}
}
module.exports={draw,permitted};
