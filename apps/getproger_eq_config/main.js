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
const HU = require('./hu-audio');

mgu.run({ start(ctx) {
    const ui=ctx.ui, log=ctx.log, profiles=new ProfileStore(ctx.dataDir);
    // Older learned slot numbers are not tied to this HU or to its active audio route.
    const bindings=Observed.bindings(),audio=new Audio(ctx.signals,log,bindings);
    const readGongs=require('./gong').reader(ctx.signals);
    const settings=ctx.settings || {get(){return 'harman';},set(){}};
    const names=M.names.filter(name=>name!=='Settings');
    const s={language:settings.get('language')==='en'?'en':'ru',skin:Object.prototype.hasOwnProperty.call(Appearance.skins,settings.get('skin'))?settings.get('skin'):'m',tab:'Profiles',audioType:'harman',names, selected:names[0],preview:null,active:null,draft:profiles.get(names[0]),
        current:{},ticks:{},scene:{},surround:false,surroundLevel:0,available:{},bindings,editing:null,profileScroll:0,targets:[],status:'Checking audio...',error:false,writing:false};
    let loop, timer, pending=[], eventTimer, lastRefresh=0, applyError=null;
    const say=(v,e)=>{s.status=String(v);s.error=!!e;if(loop)loop.kick();};
    const eqIds=['bass','treble'].concat(M.eqIds);
    function refreshActive() {
        const ids=eqIds.filter(id=>s.available[id]);
        if (ids.length!==eqIds.length) {s.active=null;return;}
        const candidates=names.filter(name=>{const p=profiles.get(name);return ids.every(id=>M.value(p,id)===s.ticks[id]);});
        s.active=candidates.includes(s.selected)?s.selected:(candidates[0]||null);
    }
    function syncDisplay() {
        s.draft=M.fromTicks(s.ticks,M.defaults('Flat'));
        s.scene={balance:s.ticks.balance,fader:s.ticks.fader};
        const padReady=s.available.balance&&s.available.fader;
        if(!padReady)s.positionPreview=null;
        s.surround=!!s.ticks.surround;s.surroundLevel=s.ticks.surroundLevel;
        const padSelected=s.editing==='position-x'||s.editing==='position-y';
        if(s.editing&&!(padSelected?padReady:s.available[s.editing]))s.editing=null;
        refreshActive();
        if(s.active)s.selected=s.active;
    }
    async function read() {
        const shot=await audio.snapshot(), points=C.index(shot.points), current={},ticks={},available={};
        for(const id of eqIds.concat(['balance','fader','surround','surroundLevel'])) {
            const b=s.bindings[id],point=b&&points[b.id];
            if(!C.validBinding(b)||!point)continue;
            const normalized=id==='surround'? (point.value===0||point.value===1?point.value:null):C.normalized(b,point.value);
            if(normalized===null)continue;
            current[id]=point.value; ticks[id]=id==='surround'?!!point.value:Math.round(normalized*(id==='surroundLevel'?2:10));available[id]=true;
        }
        s.current=current;s.ticks=ticks;s.available=available;s.volume=audio.volume;lastRefresh=Date.now();
        if(!s.writing&&!pending.length)syncDisplay();
        return shot;
    }
    async function applyValues(values) {
        await read();
        const base={},draft={};
        // Tone controls may move several bands. Write them before the requested bands.
        const order=eqIds.concat(['balance','fader','surround','surroundLevel']);
        order.filter(id=>Object.prototype.hasOwnProperty.call(values,id)).forEach(id=>{
            const b=s.bindings[id];
            if(!s.available[id]||!C.validBinding(b)||!C.rawValue(s.current[id]))throw new Error('Audio control unavailable: '+id);
            base[id]=s.current[id];
            draft[id]=id==='surround'?(values[id]?1:0):C.rawFromNormalized(b,values[id]/(id==='surroundLevel'?2:10));
        });
        if(!Object.keys(draft).length)throw new Error('Audio controls unavailable');
        await audio.apply(s.bindings,draft,base);
        await read();
        if(Object.keys(draft).some(id=>s.current[id]!==draft[id]))throw new Error('Audio readback failed');
    }
    async function drain() {
        if(s.writing)return;
        s.writing=true;
        while(pending.length) {
            const job=pending.shift();
            try {
                await applyValues(job.values);
                if(job.selectName){s.selected=job.selectName;if(s.preview===job.selectName)s.preview=null;}
                if(job.flat){s.selected='Flat';s.preview=null;}
                if(job.profile&&eqIds.every(id=>s.available[id]))profiles.save(job.profile,M.fromTicks(s.ticks,profiles.get(job.profile)));
                if(!pending.length)say(job.message||'Audio updated');
            } catch(e) {
                pending=[];
                try { await read(); }catch(_){s.current={};s.ticks={};s.available={};s.volume=null;}
                applyError=e.rollbackChecked
                    ? (e.rollbackFailed.length?'Rollback not confirmed':'Previous settings verified')
                    : (e.message==='Audio readback failed'?e.message:'Settings not applied');
                say(applyError,true);log.warn(String(e.stack||e));
            }
        }
        s.writing=false;syncDisplay();if(loop)loop.kick();
    }
    function enqueue(job) {
        applyError=null;
        const prior=pending.length&&pending[pending.length-1].kind===job.kind?pending.length-1:-1;
        if(prior>=0){
            if(job.kind==='scene'||job.kind==='edit')job.values=Object.assign({},pending[prior].values,job.values);
            pending[prior]=job;
        }
        else pending.push(job);
        clearTimeout(timer);timer=setTimeout(drain,70);say('Applying changes');
    }
    function profileValues(p) {const values={};eqIds.forEach(id=>{if(s.available[id])values[id]=M.value(p,id);});return values;}
    function select(name) {
        if(!names.includes(name)||!eqIds.every(id=>s.available[id]))return;
        s.editing=null;enqueue({kind:'profile',values:profileValues(profiles.get(name)),selectName:name,message:name+' applied'});
    }
    function edit(id,n) {
        if(!s.available[id])return;
        n=id==='surroundLevel'?Math.max(-2,Math.min(2,Math.round(n))):M.tick(n);
        if(s.tab==='Profiles'&&eqIds.includes(id)) {
            M.set(s.draft,id,n);
            const profile=s.active&&s.active!=='Flat'?s.active:null;
            enqueue({kind:'edit',values:{[id]:n},profile,message:'Audio updated'});
        } else if(s.tab==='Scene'&&(id==='balance'||id==='fader')) {
            s.scene[id]=n; enqueue({kind:'scene',values:{[id]:n},message:'Scene updated'});
        } else if(s.tab==='Surround'&&id==='surroundLevel') {
            s.surroundLevel=n;enqueue({kind:'level',values:{[id]:n},message:'Surround updated'});
        }
    }
    const a={
        openCoding(){
            if(s.tab!=='Settings')return;
            s.coding=HU.read();
            if(loop)loop.kick();
        },
        async readGongs(){
            if(s.tab!=='Settings'||s.gongLoading)return;
            s.gongLoading=true;s.gongs=null;if(loop)loop.kick();
            try {s.gongs=await readGongs();}
            catch(e){log.warn('GongPlayer: '+String(e));}
            finally {s.gongLoading=false;if(loop)loop.kick();}
        },
        back(){
            if(s.coding){s.coding=null;if(loop)loop.kick();return;}
            return Promise.resolve(ui.close('MAIN')).catch(e=>{say('Back unavailable',true);log.warn(String(e));});
        },
        tab(i){const label=Tabs.entries(s.audioType)[i];if(label){s.tab=label;s.dragBand=null;s.editing=null;s.coding=null;s.positionPreview=null;if(loop)loop.kick();}},
        profile:select,
        preview(name){
            const i=names.indexOf(name);if(i<0)return;
            const first=Math.floor(s.profileScroll/50);
            if(i<first||i>=first+6)s.profileScroll=Math.max(0,Math.min(names.length-6,i-2))*50;
            s.preview=name;s.tab='Presets';if(loop)loop.kick();
        },
        applyPreview(){if(s.preview)select(s.preview);},
        quickPreset(name){
            if(!names.includes(name))return;
            s.preview=name;s.profileScroll=Math.max(0,names.indexOf(name)-5)*50;
            if(loop)loop.kick();
        },
        cycleHomePreset(delta){const i=Math.max(0,names.indexOf(s.preview||s.selected));a.quickPreset(names[(i+delta+names.length)%names.length]);},

        navigateProfile(index,delta){
            const next=Math.max(0,Math.min(names.length-1,index+delta));if(next===index)return false;
            const first=Math.floor(s.profileScroll/50),newFirst=next<first?next:next>=first+6?next-5:first;
            s.profileScroll=newFirst*50;
            if(ctx.display){ctx.display.focusKey='tgt:profile-'+next;ctx.display.focusTab=null;ctx.display.focused=null;}
            if(loop)loop.kick();return true;
        },
        toggleEdit(id){s.editing=s.editing===id?null:id;if(loop)loop.kick();},
        position(phase,balance,fader){
            if(s.tab!=='Scene'||!s.available.balance||!s.available.fader)return;
            if(phase!==1&&!s.positionPreview)return;
            const valid=Number.isFinite(balance)&&Number.isFinite(fader);
            s.editing=null;
            if(phase===3){
                s.positionPreview=null;
                if(valid){
                    const values={};
                    if(s.scene.balance!==balance)values.balance=M.tick(balance);
                    if(s.scene.fader!==fader)values.fader=M.tick(fader);
                    if(Object.keys(values).length){
                        Object.assign(s.scene,values);
                        enqueue({kind:'scene',values,message:'Scene updated'});
                    }
                }
            }else if(valid)s.positionPreview={balance:M.tick(balance),fader:M.tick(fader)};
            if(loop)loop.kick();
        },
        edit,
        dragBand(id,phase,y){
            s.dragBand=phase===3?null:id;
            s.editing=id;
            const tick=view.tickAt(y);
            if(tick!==M.value(s.draft,id))edit(id,tick);
            if(loop)loop.kick();
        },
        touchEdit(id,y){edit(id,view.tickAt(y,id==='surroundLevel'?2:10));},
        flat(){if(!eqIds.every(id=>s.available[id]))return;s.editing=null;enqueue({kind:'profile',flat:true,values:profileValues(M.defaults('Flat')),message:'EQ flat verified'});},
        resetProfile(){const p=M.defaults(s.selected);enqueue({kind:'profile',values:profileValues(p),profile:s.selected, message:s.selected+' reset'});},
        resetScene(){const v={};['balance','fader'].forEach(id=>{if(s.available[id]){s.scene[id]=0;v[id]=0;}});enqueue({kind:'scene',values:v,message:'Scene reset'});},
        toggleSurround(){if(!s.available.surround)return;const value=!s.surround;s.surround=value;enqueue({kind:'surround',values:{surround:value},message:'Surround updated'});},
        language(value){if(!['ru','en'].includes(value))return;s.language=value;settings.set('language',value);if(loop)loop.kick();},
        skin(value){if(!Object.prototype.hasOwnProperty.call(Appearance.skins,value))return;s.skin=value;settings.set('skin',value);if(loop)loop.kick();}
    };
    const syncNative=require('./native-fallback').bind(ctx,s,a,M);
    ctx.onTab(a.tab);
    if(ctx.onScroll)ctx.onScroll((dy)=>{
        if(s.tab!=='Presets')return false;
        const max=Math.max(0,(s.names.length-6)*50),next=Math.max(0,Math.min(max,s.profileScroll+dy));
        if(next===s.profileScroll)return false;
        s.profileScroll=next;if(loop)loop.kick();return true;
    });
    ctx.onTap((x,y)=>{const target=s.targets.slice().reverse().find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h);if(target)target.run();});
    if(ctx.onTouch)ctx.onTouch(()=>{});
    async function render(){syncNative();const cv=ctx.canvas(1600,520);view.draw(cv,ctx.theme(),s,a,profiles);await ui.image('MAIN_GFX',cv);}
    loop=ctx.loop('MAIN',3,render);
    async function refresh() {
        try {
            await audio.connect();
            await read();
            if(!s.writing&&!pending.length){
                const connected=Object.keys(s.available).length>0;
                if(applyError)say(applyError,true);
                else say(connected?'Audio connected':'Audio unavailable',!connected);
            }
        } catch(e) {
            if(s.writing||pending.length)return;
            s.current={};s.ticks={};s.available={};s.volume=null;syncDisplay();say(applyError||e.message,true);
        }
    }
    const readVolume=require('./volume').monitor(ctx.signals,level=>{
        s.groupLevel=level;
        if(loop&&ui.isVisible('MAIN'))loop.kick();
    });
    ui.onVisible((screen,visible)=>{
        if(screen!=='MAIN')return;
        if(visible)readVolume();
        if(!visible){
            // The knob may move in the previous menu. Its next sample is a baseline.
            s.dragBand=null;s.editing=null;s.positionPreview=null;s.coding=null;
            if(ctx.display){
                ctx.display.ccuLast=null;
                ctx.display.focusKey=ctx.display.focusTab=ctx.display.focused=null;
                ctx.display.touchTarget=ctx.display.ownDown=null;
            }
        }else if(!s.writing&&!pending.length&&Date.now()-lastRefresh>3000)refresh();
    });
    audio.onVolume=value=>{s.volume=value;if(loop&&ui.isVisible('MAIN'))loop.kick();};
    audio.onChange=()=>{clearTimeout(eventTimer);eventTimer=setTimeout(()=>{if(!s.writing&&!pending.length&&ui.isVisible('MAIN'))refresh();},450);};
    render().catch(e=>log.warn(e));
    setImmediate(async()=>{await refresh();readVolume();s.profileScroll=Math.max(0,names.indexOf(s.selected)-5)*50;});
} });
