'use strict';
const service='de.bmw.infotainment.am.audiocontrol.AudioControl';
const groups=['VG_NONE','VG_CURRENT','VG_MEDIA','VG_VOICE_COMMUNICATION','VG_TELEPHONY_RINGTONE',
    'VG_NAVIGATION','VG_VOICE_ASSISTANT','VG_TRAFFIC_ANNOUNCEMENT','VG_GONG_PDC'];
const groupId=v=>Number.isInteger(v)?v:groups.indexOf(v);
const int32=v=>Number.isInteger(v)&&v>=-2147483648&&v<=2147483647;

// Keep the level and both limits in the same concrete group. MainSink is independent.
async function sample(signals,p){
    const volgroup=await p.getValue('currentVolGroup',1500);
    const id=groupId(volgroup);
    if(id<2||id>=groups.length)return null;
    const parameterKeys=typeof volgroup==='string'?['VG_MIN_VOL','VG_MAX_VOL']:[0,1];
    const reply=await signals.call(p,'getGroupVolumeParameter',{volgroup,parameterKeys},1500);
    const rows=reply&&reply.parameterKeyValues;
    if(!Array.isArray(rows)||rows.length!==2)return null;
    const find=(k,name)=>rows.find(r=>r&&(r.key===k||r.key===name));
    const lo=find(0,'VG_MIN_VOL'),hi=find(1,'VG_MAX_VOL');
    if(!lo||!hi||!int32(lo.value)||!int32(hi.value)||lo.value>=hi.value)return null;
    const result=await signals.call(p,'getGroupVolume',{volgroup},1500);
    if(!result||!int32(result.volume)||result.volume<lo.value||result.volume>hi.value)return null;
    if(groupId(await p.getValue('currentVolGroup',1500))!==id)return null;
    return {id,min:lo.value,max:hi.value,value:result.volume};
}

function monitor(signals,show){
    let proxy,active,starting=false,running=false,revision=0,timer,level=null;
    async function refresh(){
        if(!proxy||running)return;
        running=true;
        const ticket=revision;
        let next=null;
        try{next=await sample(signals,proxy);}catch(_){}
        running=false;
        if(ticket===revision){level=next;show(level);}
        else schedule();
    }
    function schedule(){
        clearTimeout(timer);
        timer=setTimeout(refresh,120);
    }
    function changed(){
        revision++;
        level=null;
        show(null);
        schedule();
    }
    function volumeChanged(event){
        const id=event&&groupId(event.volgroup);
        if(!level||!Number.isInteger(id)||id<2||id>=groups.length)return changed();
        if(id!==level.id)return;
        if(!int32(event.volume)||event.volume<level.min||event.volume>level.max)return changed();
        revision++;
        level={id,min:level.min,max:level.max,value:event.volume};
        show(level);
        schedule();
    }
    return async function start(){
        if(starting)return;
        if(proxy)return changed();
        starting=true;
        try{
            const p=await signals.proxy(service,'1');
            const attempt={};
            active=attempt;
            await signals.on(p,'groupVolumeChanged',v=>{if(proxy&&active===attempt)volumeChanged(v);});
            await signals.on(p,'currentVolGroup',()=>{if(proxy&&active===attempt)changed();});
            proxy=p;
            await refresh();
        }catch(_){show(null);}
        finally{starting=false;}
    };
}
module.exports={sample,monitor};
