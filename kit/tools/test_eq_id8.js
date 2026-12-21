'use strict';
const assert = require('assert');
const { Display } = require('../runtime/display');
const { Recorder } = require('../runtime/record');
const G = require('../runtime/gauges');
const { Audio, checked } = require('../../apps/getproger_eq_config/audio');
const { bindings } = require('../../apps/getproger_eq_config/observed-controls');

async function main() {
    const d = Object.create(Display.prototype);
    d.gpu = { ready: true, native: true, touch: true, screen: { w: 2880, h: 960 },
        place() {}, grab() {} };
    d.screen = { name: 'MAIN', title: 'EQ DSP BMW M', buttons: [], contentAlign: 'top' };
    d.settings = { get: key => key === 'layout' ? 'full' : null };
    d.recorders = new Map(); d.layoutHandlers = []; d.ownHidden = new Set(); d.labels = {};
    d.log = { info() {}, error(e) { throw e; } };
    d._hmiBar = () => {}; d._grab = () => {};
    d._place();
    assert(d.place.full && d.own(), 'ID8 uses full screen and touch ownership');
    assert.equal(d.place.w, 2880); assert.equal(d.place.h, 764);
    assert.equal(d.place.y, 76);
    let tapped = 0;
    d.pageTargets = [{ key: 'bass-plus', x: 1480, y: 320, w: 42, h: 38, run() { tapped++; } }];
    d.tabs = []; d.sheet = null; d.barOff = 0; d._repaint = () => {};
    d._touch(1, 1500, 340); d._touch(3, 1500, 340);
    assert.equal(tapped, 1, 'ID8 touch reaches the bass control');

    const tabs = ['EQ', 'Scene', 'Presets', 'Surround', 'Settings', 'About'];
    const chrome = new Recorder(2880, 960);
    G.header(chrome, { bg: '#000000', text: '#ffffff', dim: '#888888', accent: '#00ffff' },
        84, 0, 1256, 80, 'EQ DSP BMW M', tabs, 0, [], true, true, 0);
    assert.equal(chrome.tabRects.length, tabs.length);
    d.headEnd = 1340; d.gpu.claim = () => {}; d.onTab = i => { tapped = i + 10; };
    d.tabInfo = { tabs, sel: 0, badges: [] }; d.closeSheet = () => {};
    d._claimTabs(chrome.tabRects, null);
    assert(d.place.y + d.place.oy + d.tabs[0].y * d.place.scale >= 76,
        'ID8 tabs begin inside the renderer touch area');
    for (let i = 1; i < tabs.length; i++) {
        const q = d.tabs[i], x = q.x + q.w / 2, y = q.y + q.h / 2;
        d._touch(1, x, y); d._touch(3, x, y);
        assert.equal(tapped, i + 10, 'tab '+tabs[i]+' responds');
    }

    const mapped = bindings(), state = { values: {}, writes: [] };
    const proxy = {};
    const signals = { async call(_proxy, method, args) {
        if (method === 'getListMainSinkSoundProperties') return { amError: 0, listSoundProperties: Object.entries(state.values).map(([type, value]) => ({ type: Number(type), value })) };
        if (method === 'setMainSinkSoundProperty') { state.values[args.soundProperty.type] = args.soundProperty.value; state.writes.push(args.soundProperty.type); return { amError: 0 }; }
        throw new Error(method);
    } };
    const audio = new Audio(signals, { warn() {} }); audio.command = proxy;
    const ids = ['bass', 'treble', 'eq100', 'eq200', 'eq500', 'eq1k', 'eq2k', 'eq5k', 'eq10k'];
    for (const id of ids) state.values[mapped[id].key] = 0;
    for (const id of ids) {
        await audio.apply({ [id]: mapped[id] }, { [id]: 1 }, { [id]: 0 });
        assert.equal(await audio.readBinding(mapped[id]), 1);
    }
    assert.deepEqual(state.writes, ids.map(id => mapped[id].key));
    assert.throws(() => checked({ amError: 6 }), /Fehler 6/, 'E_NO_CHANGE is not success');
    state.values[mapped.bass.key] = 0;
    state.values[mapped.eq100.key] = 0;
    const ordinaryCall = signals.call;
    signals.call = async (target, method, args) => {
        const reply = await ordinaryCall(target, method, args);
        if (method === 'setMainSinkSoundProperty' && args.soundProperty.type === mapped.bass.key)
            state.values[mapped.eq100.key] = 2;
        return reply;
    };
    await audio.apply({ bass: mapped.bass, eq100: mapped.eq100 }, { bass: 1, eq100: 1 }, { bass: 0, eq100: 0 });
    assert.equal(await audio.readBinding(mapped.eq100), 1, 'preset reapplies a band after bass moves it');
    console.log('ID8 placement, touch and audio readback passed');
}
main().catch(e => { console.error(e); process.exitCode = 1; });
