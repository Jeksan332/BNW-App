'use strict';
const mgu = require('./kit/mgu');
const C = require('./controls');
const P = require('./presets');
const M = require('./profile-model');
const Audio = require('./audio').Audio;
const ProfileStore = require('./profile-store').ProfileStore;
const view = require('./view');
const Tabs = require('./tabs');
const Observed = require('./observed-controls');
const Appearance = require('./appearance');

mgu.run({ start(ctx) {
    const ui=ctx.ui, log=ctx.log, profiles=new ProfileStore(ctx.dataDir), audio=new Audio(ctx.signals, log, Observed.bindings());
    const settings=ctx.settings || {get(){return 'harman';},set(){}};
    const names=M.names.filter(name=>name!=='Settings');
    const s={language:settings.get('language')==='en'?'en':'ru',skin:Object.prototype.hasOwnProperty.call(Appearance.skins,settings.get('skin'))?settings.get('skin'):'m',tab:'Profiles',audioType:settings.get('audioType') || 'harman',names, selected:names[0],active:null,draft:profiles.get(names[0]),
        current:{},ticks:{},tonePreview:{},volume:null,scene:{},surround:false,surroundLevel:0,available:{},bindings:{},editing:null,profileScroll:0,targets:[],status:'Checking audio...',error:false,writing:false};
    // Opt-in settings only; the stock settings service already loaded the app-private preferences.
    // These are not host capability or permission flags. No devices or network are opened.
    s.spectrumCenter = settings.get('spectrumCenter') === true;
    s.spectrumCluster = settings.get('spectrumCluster') === true;
    let loop, timer, pending=[], eventTimer, lastRefresh=0;
    // Lyrics is lazy and optional. Neither launch nor DSP depends on a provider.
    let lyricsPage=null,lyricsClosing=false;
    const hideLyrics=()=>{if(lyricsPage)lyricsPage.hide();};
    const updateLyrics=()=>{
        if(s.tab!=='Lyrics'||lyricsClosing||!ui.isVisible('MAIN')){hideLyrics();return;}
        try{if(!lyricsPage)lyricsPage=require('./m-lyrics/page-session').create(s,()=>ctx.lyricsProvider);lyricsPage.update(true);}
        catch(_){hideLyrics();s.mLyricsStatus='unavailable';}
    };
    const clone=o=>JSON.parse(JSON.stringify(o));
    const say=(v,e)=>{s.status=String(v);s.error=!!e;if(loop)loop.kick();};
    const eqIds=['bass','treble'].concat(M.eqIds);
    function refreshActive() {
        const ids=eqIds.filter(id=>s.available[id]&&(s.audioType!=='stereo'||id==='bass'||id==='treble'));
        if (!ids.length) {s.active=null;return;}
        const candidates=names.filter(name=>{const p=profiles.get(name);return ids.every(id=>M.value(p,id)===s.ticks[id]);});
        s.active=candidates.includes(s.selected)?s.selected:(candidates[0]||null);
    }
    async function read() {
        const shot=await audio.snapshot(), points=C.index(shot.points), current={},ticks={},available={};
        s.bindings=Observed.bindings();
        for(const id of eqIds.concat(['balance','fader','surround','surroundLevel'])) {
            const b=s.bindings[id],point=b&&points[b.id];
            if(!C.validBinding(b)||!point)continue;
            const normalized=id==='surround'? (point.value===0||point.value===1?point.value:null):C.normalized(b,point.value);
            if(normalized===null)continue;
            current[id]=point.value; ticks[id]=id==='surround'?!!point.value:Math.round(normalized*(id==='surroundLevel'?2:10));available[id]=true;
        }
        s.current=current;s.ticks=ticks;s.available=available;s.volume=audio.volume;lastRefresh=Date.now();
        if(!s.writing&&!pending.length){s.scene={balance:ticks.balance,fader:ticks.fader};s.surround=!!ticks.surround;s.surroundLevel=ticks.surroundLevel;refreshActive();}
        return shot;
    }
    async function applyValues(values) {
        await read();
        const base={},draft={};
        Object.keys(values).forEach(id=>{
            const b=s.bindings[id];
            if(!s.available[id]||!C.validBinding(b)||!C.rawValue(s.current[id]))throw new Error('Audio control unavailable: '+id);
            base[id]=s.current[id];
            draft[id]=id==='surround'?(values[id]?1:0):C.rawFromNormalized(b,values[id]/(id==='surroundLevel'?2:10));
        });
        if(!Object.keys(draft).length)throw new Error('Audio controls unavailable');
        await audio.apply(s.bindings,draft,base);
        await read();
    }
    async function drain() {
        if(s.writing)return;
        s.writing=true;
        while(pending.length) {
            const job=pending.shift();
            try {
                await applyValues(job.values);
                if(job.flat){s.selected='Flat';s.draft=M.fromTicks(s.ticks,M.defaults('Flat'));}
                if(job.profile) profiles.save(job.profile,job.profileValue);
                if(!pending.length)say(job.message||'Audio updated');
            } catch(e) {
                pending=[];
                try { await read(); }catch(_){}
                if(job.profile && s.selected===job.profile)s.draft=profiles.get(job.profile);
                say(e.message||e,true);log.warn(String(e.stack||e));
            }
        }
        s.writing=false;s.tonePreview={};s.scene={balance:s.ticks.balance,fader:s.ticks.fader};s.surround=!!s.ticks.surround;s.surroundLevel=s.ticks.surroundLevel;refreshActive();if(loop)loop.kick();
    }
    function enqueue(job) {
        const prior=pending.findIndex(p=>p.kind===job.kind);
        if(prior>=0){if(job.kind==='scene'||(job.kind==='profile'&&job.profile&&job.profile===pending[prior].profile))job.values=Object.assign({},pending[prior].values,job.values);pending[prior]=job;}
        else pending.push(job);
        clearTimeout(timer);timer=setTimeout(drain,70);if(loop)loop.kick();
    }
    function profileValues(p) {const values={};eqIds.forEach(id=>{if(s.available[id]&&(s.audioType!=='stereo'||id==='bass'||id==='treble'))values[id]=M.value(p,id);});return values;}
    function select(name) {if(!names.includes(name))return;s.selected=name;s.draft=profiles.get(name);s.editing=null;enqueue({kind:'profile',values:profileValues(s.draft),message:name+' applied'});}
    function edit(id,n) {
        if(!s.available[id]||!Number.isFinite(n)||(s.audioType==='stereo'&&M.eqIds.includes(id)))return;
        n=id==='surroundLevel'?Math.max(-2,Math.min(2,Math.round(n))):M.tick(n);
        if(s.tab==='Profiles'&&eqIds.includes(id)) {
            if(id==='bass'||id==='treble'){if(s.tonePreview[id]===n||(!Object.prototype.hasOwnProperty.call(s.tonePreview,id)&&s.ticks[id]===n))return;s.tonePreview[id]=n;}
            M.set(s.draft,id,n); const p=clone(s.draft);
            enqueue({kind:'profile',values:{[id]:n},profile:s.selected,profileValue:p,message:s.selected+' updated'});
        } else if(s.tab==='Scene'&&(id==='balance'||id==='fader')) {
            s.scene[id]=n; enqueue({kind:'scene',values:{[id]:n},message:'Scene updated'});
        } else if(s.tab==='Surround'&&id==='surroundLevel') {
            s.surroundLevel=n;enqueue({kind:'level',values:{[id]:n},message:'Surround updated'});
        }
    }
    const a={
        tab(i){const label=Tabs.entries(s.audioType,s.spectrumCenter)[i];if(label){if(label!=='Lyrics')hideLyrics();s.tab=label;s.editing=null;if(loop)loop.kick();}},
        back(){lyricsClosing=true;hideLyrics();if(typeof ui.close==='function')Promise.resolve(ui.close('MAIN')).catch(e=>say(e.message||e,true));},
        openSpectrum(){hideLyrics();s.tab=s.spectrumCenter?'M Spectrum':'Settings';s.editing=null;if(loop)loop.kick();},
        spectrumPref(key){
            if (s.tab!=='Settings'||(key!=='spectrumCenter'&&key!=='spectrumCluster')) return;
            if(!ctx.settings||typeof settings.set!=='function'){
                say(s.language==='en'?'Settings unavailable':'Настройки недоступны',true);return;
            }
            const value=!s[key];
            try {
                settings.set(key,value);
                if(settings.saveError || settings.get(key)!==value)throw new Error('not saved');
                s[key]=value;
            } catch(_) {
                // A failed Settings.save leaves its in-memory map mutated. Restore the last accepted value
                // without another disk write, so an unrelated settings change won't enable it later.
                if(settings.values && settings.get(key)===value)settings.values[key]=s[key];
                say(s.language==='en'?'Setting not saved':'Не удалось сохранить настройку',true);return;
            }
            if(loop)loop.kick();
        },
        profile:select,
        navigateProfile(index,delta){
            const next=Math.max(0,Math.min(names.length-1,index+delta));if(next===index)return false;
            const first=Math.floor(s.profileScroll/50),newFirst=next<first?next:next>=first+6?next-5:first;
            s.profileScroll=newFirst*50;
            if(ctx.display){ctx.display.focusKey='tgt:profile-'+next;ctx.display.focusTab=null;ctx.display.focused=null;}
            if(loop)loop.kick();return true;
        },
        toggleEdit(id){s.editing=s.editing===id?null:id;if(loop)loop.kick();},
        edit,
        touchEdit(id,y){edit(id,view.tickAt(y,id==='surroundLevel'?2:10));},
        flat(){const values={};M.controls.forEach(id=>{if(s.available[id]&&(s.audioType!=='stereo'||id==='bass'||id==='treble'))values[id]=0;});s.editing=null;enqueue({kind:'profile',flat:true,values,message:'EQ flat verified'});},
        resetProfile(){s.draft=M.defaults(s.selected);const p=clone(s.draft);enqueue({kind:'profile',values:profileValues(p),profile:s.selected,profileValue:p,message:s.selected+' reset'});},
        resetScene(){const v={};['balance','fader'].forEach(id=>{if(s.available[id]){s.scene[id]=0;v[id]=0;}});enqueue({kind:'scene',values:v,message:'Scene reset'});},
        toggleSurround(){if(!s.available.surround)return;const value=!s.surround;s.surround=value;enqueue({kind:'surround',values:{surround:value},message:'Surround updated'});},
        language(value){if(!['ru','en'].includes(value))return;s.language=value;settings.set('language',value);if(loop)loop.kick();},
        skin(value){if(!Object.prototype.hasOwnProperty.call(Appearance.skins,value))return;s.skin=value;settings.set('skin',value);if(loop)loop.kick();},
        audioType(type){if(!['stereo','harman'].includes(type))return;s.audioType=type;settings.set('audioType',type);s.editing=null;if(!Tabs.entries(type,s.spectrumCenter).includes(s.tab))s.tab='Scene';if(loop)loop.kick();}
    };
    ctx.onTab(a.tab);
    if(ctx.onScroll)ctx.onScroll((dy)=>{
        if(s.tab!=='Presets')return false;
        const max=Math.max(0,(s.names.length-6)*50),next=Math.max(0,Math.min(max,s.profileScroll+dy));
        if(next===s.profileScroll)return false;
        s.profileScroll=next;if(loop)loop.kick();return true;
    });
    ctx.onTap((x,y)=>{const target=s.targets.slice().reverse().find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h);if(target)target.run();});
    if(ctx.onTouch)ctx.onTouch(()=>{});
    async function render(){updateLyrics();const cv=ctx.canvas(1600,520);cv.performanceExpand=!!(ctx.display&&ctx.display.gpu&&ctx.display.gpu.onScreen===true&&typeof ctx.display.active==='function'&&ctx.display.active('MAIN'));view.draw(cv,ctx.theme(),s,a,profiles);await ui.image('MAIN_GFX',cv);}
    loop=ctx.loop('MAIN',3,render);
    ui.onVisible((screen,visible)=>{if(screen==='MAIN'){lyricsClosing=!visible;if(!visible)hideLyrics();}if(screen==='MAIN'&&visible&&!s.writing&&Date.now()-lastRefresh>3000)audio.connect().then(read).then(()=>say('Audio connected')).catch(e=>say(e.message,true));});
    audio.onVolume=value=>{s.volume=value;if(loop)loop.kick();};
    audio.onChange=()=>{clearTimeout(eventTimer);eventTimer=setTimeout(()=>{if(!s.writing&&!pending.length&&ui.isVisible('MAIN'))read().then(()=>say('Audio connected')).catch(e=>say(e.message,true));},450);};
    render().catch(e=>log.warn(e));
    setImmediate(()=>audio.connect().then(read).then(()=>{if(s.active){s.selected=s.active;s.draft=profiles.get(s.active);s.profileScroll=Math.max(0,names.indexOf(s.active)-5)*50;}say(Object.keys(s.available).length?'Audio connected':'Audio unavailable');}).catch(e=>say(e.message,true)));
} });
