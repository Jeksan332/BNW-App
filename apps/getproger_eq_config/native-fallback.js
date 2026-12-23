'use strict';
// Standard RHMI controls only. All audio changes still go through the ordinary guarded editor.
const ids = ['EQ_PAGE','EQ_BAND','EQ_MINUS','EQ_PLUS'];
const pagesRu = {Profiles:'Эквалайзер',Scene:'Сцена',Presets:'Пресеты',Surround:'Объём',Settings:'Настройки',About:'О программе'};
const valid = n => Number.isInteger(n) && n >= -10 && n <= 10;
const signed = n => (n > 0 ? '+' : '') + n;

function bind(ctx, s, a, M) {
    const ui=ctx.ui, disp=ctx.display;
    if (!ui || !ui.rhmi || typeof ui.rhmi.getByName!=='function' || typeof ui.onClick!=='function' ||
        ids.some(id=>!ui.rhmi.getByName(id))) return ()=>{};
    let at=0;
    const band=()=>M.eqIds[at], eq=()=>s.tab==='Profiles';
    const own=()=>!!(disp && disp.own && disp.active && disp.own() && disp.active());
    const live=()=>!!(ui.isVisible && ui.isVisible('MAIN') && (!ui.hasFocus || ui.hasFocus('MAIN')) && !own());
    // Each input is relative to the most recent local edit, not to the previous delayed readback.
    // read() updates confirmed ticks; syncDisplay() replaces the draft after success, rollback or loss of data.
    function levels(id) {
        const confirmed=s.ticks[id], target=s.draft && M.value(s.draft,id);
        return (s.available[id] && valid(confirmed) && valid(target)) ? {confirmed,target} : null;
    }
    // HMI setters can be asynchronous. Only keep the newest requested value for each independent cell.
    // Serialize writes to a given cell so a slow previous label cannot replace the confirmed final value.
    const cells=Object.create(null);
    function publish(method,id,value) {
        if(typeof ui[method]!=='function')return;
        const key=method+':'+id, c=cells[key] || (cells[key]={busy:false});
        c.want=value;
        function send() {
            if(c.busy || c.sent===c.want)return;
            const current=c.want;
            c.busy=true;c.sent=current;
            const done=()=>{c.busy=false;if(c.want!==current)send();};
            try {
                const r=ui[method](id,current);
                if(r && typeof r.then==='function')Promise.resolve(r).then(done,done);else done();
            } catch(_) {done();}
        }
        send();
    }
    function refresh() {
        const ru=s.language!=='en', id=band(), x=levels(id), hz=M.frequencies[at];
        let label=(ru?'Полоса ':'Band ')+hz+(ru?' Гц':' Hz');
        if(x)label+=': '+signed(x.confirmed)+(x.target===x.confirmed?'':' → '+signed(x.target));
        const page=(ru?'Экран: ':'Page: ')+(ru?(pagesRu[s.tab]||s.tab):s.tab);
        [page,label,'−1','+1'].forEach((v,i)=>publish('text',ids[i],v));
        const can=!!(eq() && x && !s.writing);
        publish('enabled',ids[2],can && x.target > -10);
        publish('enabled',ids[3],can && x.target < 10);
    }
    ids.forEach(id=>{if(ctx.hideButton)ctx.hideButton(id);});
    ui.onClick(ids[0],()=>{
        if(!live())return;
        const ts=require('./tabs').entries(s.audioType);
        a.tab((ts.indexOf(s.tab)+1)%ts.length);refresh();
    });
    ui.onClick(ids[1],()=>{
        if(!live())return;
        if(eq())at=(at+1)%M.eqIds.length;else a.tab(0);
        s.editing=s.available[band()]?band():null;refresh();
    });
    function step(n) {
        if(!live() || !eq() || s.writing)return;
        const id=band(), x=levels(id);
        if(!x || !valid(x.target+n))return;
        s.editing=id;
        a.edit(id,x.target+n); // merges unsent edits per band, then verifies them via ordinary readback
        refresh();
    }
    ui.onClick(ids[2],()=>step(-1)); ui.onClick(ids[3],()=>step(1));
    return refresh;
}
module.exports={bind};
