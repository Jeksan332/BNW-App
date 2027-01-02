'use strict';
// Foreground-only app-owned binding. The production MGU context does not yet expose a
// verified provider; no discovery, new permissions, network or fabricated feed is performed.
function create(state,providerRead){
 let controller=null,provider=null,active=false;
 function hide(){
  if(controller){try{controller.close();}catch(_){}}
  controller=null;provider=null;active=false;
  delete state.mLyricsRead;delete state.mLyricsNow;state.mLyricsStatus='idle';
 }
 function update(visible){
  if(visible!==true||state.tab!=='Lyrics'){hide();return;}
  let p;
  try{p=providerRead();}catch(_){p=null;}
  if(!p||p.authorized!==true||p.sourceVerified!==true){hide();state.mLyricsStatus='no-source';return;}
  if(active&&provider===p){try{controller.tick();state.mLyricsStatus=controller.status();}catch(_){hide();state.mLyricsStatus='unavailable';}return;}
  hide();
  try{
   const opts={session:p.session,clock:()=>p.clock(),metadataRead:n=>p.metadataRead(n),stateRead:n=>p.stateRead(n),lookup:q=>p.lookup(q)};
   controller=require('./controller').create(opts);
   provider=p;active=true;
   // The view only reads frames through this controller. The supplied host remains responsible for authorization.
   state.mLyricsRead=()=>{if(!controller||!provider||provider.authorized!==true||provider.sourceVerified!==true){hide();return null;}const f=controller.viewState.mLyricsRead();if(controller)state.mLyricsStatus=controller.status();return f;};
   state.mLyricsNow=()=>controller?controller.viewState.mLyricsNow():NaN;
   controller.show();state.mLyricsStatus=controller.status();
  }catch(_){hide();state.mLyricsStatus='unavailable';}
 }
 return {update,hide};
}
module.exports={create};
