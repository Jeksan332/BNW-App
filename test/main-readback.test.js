'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {Audio} = require('../apps/getproger_eq_config/audio');
const bindings = require('../apps/getproger_eq_config/observed-controls').bindings();

async function simulated(change) {
    const values = {6:0, 7:0}, writes = [];
    let reads = 0;
    const audio = new Audio({
        async proxy() { return {}; },
        async call(p, method, args) {
            if (method === 'getListMainSinks') return {amError:0,listMainSinks:[{sinkID:1,name:'MainSink'}]};
            assert.equal(args.sinkID, 1);
            if (method === 'getListMainSinkSoundProperties') {
                change(values, writes, ++reads);
                return {amError:0,listSoundProperties:[6,7].map(type => ({type,value:values[type]}))};
            }
            assert.equal(method, 'setMainSinkSoundProperty');
            const {type,value} = args.soundProperty;
            writes.push([type,value]);
            values[type] = value;
            return {amError:0};
        }
    }, {warn() {}}, bindings);
    await audio.connect();
    await audio.snapshot();
    reads = 0;
    return {audio, values, writes};
}

test('MainSink must confirm the complete curve in a single reply', async () => {
    let sample = 0;
    const {audio} = await simulated((v, writes) => {
        if (writes.length !== 2) return;
        // After the second write, only one of the bands matches in each reply.
        v[6] = sample++ % 2;
        v[7] = 1 - v[6];
    });
    await assert.rejects(audio.apply(bindings,{eq100:1,eq200:1},{eq100:0,eq200:0}), /Rücklesen/);
});

test('a change to another target between preflight and first write cancels the stale edit', async () => {
    const {audio, values, writes} = await simulated((v, _, n) => { if (n === 2) v[7] = -1; });
    await assert.rejects(audio.apply(bindings,{eq100:2,eq200:1},{eq100:0,eq200:0}), /außerhalb/);
    assert.deepEqual(writes, []);
    assert.equal(values[7], -1);
});

test('a return to zero cannot confirm a requested -10 step', async () => {
    const {audio, writes} = await simulated((v, w) => { if (w.length) v[6] = 0; });
    await assert.rejects(audio.apply(bindings,{eq100:-10},{eq100:0}),
        e => e.rollbackChecked && !e.rollbackFailed.length && /Rücklesen/.test(e.message));
    assert.deepEqual(writes, [[6,-10]]);
});
