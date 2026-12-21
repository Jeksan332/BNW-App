'use strict';
const GONG = 'de.bmw.infotainment.gp.gongplayer.IGPCommand';

function sample(row) {
    const raw = row && row.sample;
    const id = typeof raw === 'string' && /^SET[1-5]$/.test(raw) ? Number(raw[3])-1 : raw;
    if (!Number.isInteger(id) || id < 0 || id > 4 || typeof row.sampleName !== 'string' ||
        !row.sampleName.trim() || row.sampleName.length > 128 || /[\x00-\x1f\x7f]/.test(row.sampleName))
        throw Error('Invalid GongPlayer sample');
    return {id, name:row.sampleName.trim()};
}

// Called only by the Settings button. Never infer a brand from a SET index.
function reader(signals) {
    let proxy, pending;
    async function read() {
        if (!proxy) proxy = await signals.proxy(GONG, '1');
        const reply = await signals.call(proxy, 'getAllSampleSets', {}, 3000);
        if (!reply || !Array.isArray(reply.listSampleNames) || reply.listSampleNames.length > 50)
            throw Error('Invalid GongPlayer reply');
        const sets = reply.listSampleNames.map(sample);
        const status = sample(await proxy.getValue('sampleSetStatus', 3000));
        const matches = sets.filter(item => item.id === status.id);
        return {sets, active:matches.length === 1 && matches[0].name === status.name ? status : null};
    }
    return function load() {
        if (pending) return pending;
        pending = read().then(result => { pending=null; return result; },
            error => { pending=null; proxy=null; throw error; });
        return pending;
    };
}
module.exports = {GONG, reader};
