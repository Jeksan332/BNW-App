'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../apps/getproger_eq_config/profile-model');
const {bind} = require('../apps/getproger_eq_config/native-fallback');

function fixture(value=0) {
    const s={tab:'Profiles', language:'ru', audioType:'harman', ticks:{eq100:value,eq200:0},
        available:{eq100:true,eq200:true}, draft:M.fromTicks({eq100:value,eq200:0},M.defaults('Flat')), writing:false};
    const labels={}, enabled={}, click={}, edits=[];
    const state={visible:true,focused:true,owner:false};
    const ctx={ui:{rhmi:{getByName:()=>true}, onClick:(k,fn)=>{click[k]=fn;}, isVisible:()=>state.visible,
        hasFocus:()=>state.focused, text:(k,v)=>{labels[k]=v;}, enabled:(k,v)=>{enabled[k]=v;}},
        display:{own:()=>state.owner,active:()=>state.owner},hideButton(){}};
    const a={edit(id,n){edits.push([id,n]);M.set(s.draft,id,n);},tab(i){s.tab=require('../apps/getproger_eq_config/tabs').entries(s.audioType)[i];}};
    const refresh=bind(ctx,s,a,M);refresh();
    return {s,state,labels,enabled,click,edits,refresh};
}
test('three native presses inside one readback interval advance three steps, not one',()=>{
    const f=fixture();f.click.EQ_PLUS();f.click.EQ_PLUS();f.click.EQ_PLUS();
    assert.deepEqual(f.edits,[['eq100',1],['eq100',2],['eq100',3]]);
    assert.equal(f.s.ticks.eq100,0,'no confirmation may be invented');
    assert.match(f.labels.EQ_BAND,/0.*[+]3/);
    f.s.ticks.eq100=3;f.refresh();assert.equal(f.labels.EQ_BAND,'Полоса 100 Гц: +3');
});
test('opposite direction cancels the unsent step and separate bands keep independent targets',()=>{
    const f=fixture();f.click.EQ_PLUS();f.click.EQ_MINUS();f.click.EQ_BAND();f.click.EQ_MINUS();f.click.EQ_MINUS();
    assert.deepEqual(f.edits,[['eq100',1],['eq100',0],['eq200',-1],['eq200',-2]]);
    assert.equal(f.labels.EQ_BAND,'Полоса 200 Гц: 0 → -2');
});
test('both range bounds hold before readback; reversing from a limit works immediately',()=>{
    for(const direction of [1,-1]){const f=fixture(9*direction),grow=direction===1?'EQ_PLUS':'EQ_MINUS',back=direction===1?'EQ_MINUS':'EQ_PLUS';
        for(let i=0;i<5;i++)f.click[grow]();assert.deepEqual(f.edits,[['eq100',10*direction]]);
        assert.equal(f.enabled[grow],false);f.click[back]();assert.equal(f.enabled[grow],true);assert.equal(f.s.draft.eq[0],9*direction);}
});
test('re-read after rejection removes the target; next press starts at confirmed level',()=>{
    const f=fixture(3);f.click.EQ_PLUS();f.click.EQ_PLUS();f.s.writing=true;f.refresh();f.click.EQ_MINUS();
    f.s.writing=false;f.s.draft=M.fromTicks(f.s.ticks,M.defaults('Flat'));f.refresh();
    assert.equal(f.labels.EQ_BAND,'Полоса 100 Гц: +3');f.click.EQ_MINUS();assert.deepEqual(f.edits,[['eq100',4],['eq100',5],['eq100',2]]);
});
test('no events go to the hidden, out-of-focus, renderer-owned, busy or non-EQ native screen',()=>{
    const f=fixture();
    for(const [key,v] of [['visible',false],['focused',false],['owner',true]]){const old=f.state[key];f.state[key]=v;f.click.EQ_PLUS();f.state[key]=old;}
    f.s.writing=true;f.click.EQ_PLUS();f.s.writing=false;f.click.EQ_PAGE();f.click.EQ_PLUS();
    f.click.EQ_BAND();f.s.available.eq100=false;f.refresh();f.click.EQ_PLUS();assert.equal(f.enabled.EQ_PLUS,false);assert.deepEqual(f.edits,[]);
});
test('malformed or missing readback cannot enable a step, even with an existing draft',()=>{
    for(const value of [undefined,null,NaN,11,-11]){const f=fixture();f.s.ticks.eq100=value;f.refresh();f.click.EQ_PLUS();f.click.EQ_MINUS();
        assert.equal(f.enabled.EQ_PLUS,false);assert.equal(f.enabled.EQ_MINUS,false);assert.deepEqual(f.edits,[]);}
});
test('a late native label cannot replace its latest confirmed value',async()=>{
    const s={tab:'Profiles',language:'en',ticks:{eq100:0},available:{eq100:true},draft:M.defaults('Flat')};
    const shown=[],pending=[],click={};
    const ui={rhmi:{getByName:()=>true},onClick:(k,fn)=>{click[k]=fn;},isVisible:()=>true,
        text:(k,value)=>{ if(k==='EQ_BAND')return new Promise(done=>{pending.push(()=>{shown.push(value);done();});}); }};
    const refresh=bind({ui},s,{edit:(id,n)=>M.set(s.draft,id,n)},M);refresh();click.EQ_PLUS();click.EQ_PLUS();
    s.ticks.eq100=2;refresh();assert.equal(pending.length,1);pending.shift()();await Promise.resolve();
    assert.equal(pending.length,1);pending.shift()();await Promise.resolve();
    assert.deepEqual(shown,['Band 100 Hz: 0','Band 100 Hz: +2']);
});
