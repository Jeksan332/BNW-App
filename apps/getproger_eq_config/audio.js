'use strict';
const C = require('./controls');
const COMMAND = 'org.genivi.am.commandinterface.CommandControl';
const CAREQ = 'de.bmw.infotainment.am.carequalizing.CarSpecificEqualizingData';

function checked(reply) {
    // Native signal wrappers may expose the success enum as numeric 0 or textual E_OK.
    if (!reply || (reply.amError !== 0 && reply.amError !== 'E_OK')) throw new Error('Audio-Manager: ' + (reply && reply.amError !== undefined ? 'Fehler ' + reply.amError : 'keine gültige Antwort'));
    return reply;
}
function array(reply, key) {
    checked(reply);
    if (!Array.isArray(reply[key])) throw new Error('Audio-Antwort enthält keine Werteliste: ' + key);
    return reply[key];
}

class Audio {
    constructor(signals, log, mainBindings) {
        this.mainBindings = mainBindings;
        this.signals = signals; this.log = log; this.command = null; this.car = {};
        this.errors = []; this.last = null; this.onChange = null; this.writing = false; this.reading = null;
        this.ready = false; this.connecting = null;
        this.mainSink = null; this.volume = null; this.onVolume = null; this.volumeRevision = 0;
    }
    note(e) { const s = String(e && e.message || e); this.errors.push(s); this.errors = this.errors.slice(-12); this.log.warn(s); }
    async call(p, name, args) { return checked(await this.signals.call(p, name, args || {}, 2000)); }
    async connect() {
        if (this.connecting) return this.connecting;
        this.connecting = this._connect().then(() => { this.connecting = null; }, (e) => { this.connecting = null; throw e; });
        return this.connecting;
    }
    async _connect() {
        if (!this.command) {
            try {
                this.command = await this.signals.proxy(COMMAND, '1');
                const events = ['mainSinkSoundPropertyChanged'];
                if (!this.mainBindings) events.push('systemPropertyChanged');
                for (const name of events) {
                    if (this.signals.on) await this.signals.on(this.command, name, () => this.changed(), this.log).catch((e) => this.note(e));
                }
                if (this.signals.on) await this.signals.on(this.command, 'volumeChanged', event => {
                    if (!event || !this.mainSink || event.sinkID !== this.mainSink || !this.validVolume(event.volume)) return;
                    this.volumeRevision++;
                    this.volume = event.volume;
                    if (this.onVolume) this.onVolume(this.volume);
                }, this.log).catch((e) => this.note(e));
            } catch (e) { this.note(e); }
        }
        if (this.mainBindings) { this.ready = !!this.command; return; }
        for (const instance of [1, 2]) {
            if (this.car[instance]) continue;
            try {
                const p = await this.signals.proxy(CAREQ, String(instance)); this.car[instance] = p;
                if (this.signals.on) await this.signals.on(p, 'eqDataChanged', () => this.changed(), this.log).catch((e) => this.note(e));
            } catch (e) { this.note(e); }
        }
        this.ready = true;
    }
    changed() { if (this.onChange) this.onChange(); }
    // am_mainVolume_t is Int16. Its wire type does not establish a percentage scale.
    validVolume(n) { return Number.isInteger(n) && n >= -32768 && n <= 32767; }
    async snapshot() {
        // Coalesce UI refreshes, and never overlap a native request with another refresh.
        if (this.reading) return this.reading;
        this.reading = this._snapshot().then((s) => { this.last = s; this.reading = null; return s; }, (e) => { this.reading = null; throw e; });
        return this.reading;
    }
    async _snapshot() {
        const points = [], errors = [], scopes = [];
        const attempt = async (scope, fn) => { try { const p = await fn(); C.index(p); points.push.apply(points, p); scopes.push(scope); } catch (e) { errors.push(scope + ': ' + String(e.message || e)); } };
        if (this.command) {
            if (!this.mainBindings) await attempt('system', async () => array(await this.call(this.command, 'getListSystemProperties'), 'listSystemProperties')
                .map((p) => ({ kind: 'system', entity: 0, key: p.type, value: p.value })));
            try {
                const revision = this.volumeRevision;
                const sinks = array(await this.call(this.command, 'getListMainSinks'), 'listMainSinks');
                if (sinks.length > 100) throw new Error('Zu viele Audioausgänge.');
                const main = sinks.filter(s => s.sinkID === 1);
                this.mainSink = main.length === 1 && main[0].name === 'MainSink' ? 1 : null;
                if (!this.mainSink) this.volume = null;
                else if (revision === this.volumeRevision) this.volume = this.validVolume(main[0].volume) ? main[0].volume : null;
                for (const sink of sinks) {
                    if (this.mainBindings && (!this.mainSink || sink.sinkID !== this.mainSink)) continue;
                    if (!Number.isInteger(sink.sinkID) || sink.sinkID < 1 || sink.sinkID > 65535) continue;
                    await attempt('sink:' + sink.sinkID, async () => array(await this.call(this.command, 'getListMainSinkSoundProperties', { sinkID: sink.sinkID }), 'listSoundProperties')
                        .map((p) => ({ kind: 'sink', entity: sink.sinkID, key: p.type, value: p.value, name: String(sink.name || '').slice(0, 80) })));
                }
            } catch (e) { this.volume = this.mainSink = null; errors.push('sinks: ' + String(e.message || e)); }
        }
        for (const entity of Object.keys(this.car)) {
            await attempt('car:' + entity, async () => array(await this.call(this.car[entity], 'getAllEQData'), 'eqDataSetArray')
                .map((p) => ({ kind: 'car', entity: Number(entity), key: p.key, value: p.data })));
        }
        C.index(points);
        return { at: Date.now(), points, scopes, errors };
    }
    async writePoint(b, value) {
        if (!C.validBinding(b) || !C.rawValue(value) || value < b.low || value > b.high) throw new Error('Wert außerhalb des gelernten Bereichs.');
        if (this.mainBindings && (b.source !== 'observed-v1' || b.entity !== this.mainSink ||
            !this.mainBindings[b.control] || this.mainBindings[b.control].id !== b.id)) throw new Error('Audio control unavailable');
        if (b.kind === 'car') {
            if (!this.car[b.entity]) throw new Error('Audio-Schnittstelle nicht verbunden.');
            return this.call(this.car[b.entity], 'setEQData', { eqData: value, eqKey: b.key });
        }
        if (!this.command) throw new Error('Audio-Manager nicht verbunden.');
        return b.kind === 'system' ? this.call(this.command, 'setSystemProperty', { property: { type: b.key, value } })
            : this.call(this.command, 'setMainSinkSoundProperty', { sinkID: b.entity, soundProperty: { type: b.key, value } });
    }
    async readBinding(b) {
        if (b.kind === 'car') {
            const r = await this.call(this.car[b.entity], 'getEQData', { eqKey: b.key });
            if (!C.rawValue(r.eqData)) throw new Error('Ungültiger Rücklesewert.');
            return r.eqData;
        }
        const r = b.kind === 'system' ? await this.call(this.command, 'getListSystemProperties')
            : await this.call(this.command, 'getListMainSinkSoundProperties', { sinkID: b.entity });
        const found = array(r, b.kind === 'system' ? 'listSystemProperties' : 'listSoundProperties').filter((p) => p.type === b.key);
        if (found.length !== 1 || !C.rawValue(found[0].value)) throw new Error('Regler nicht mehr vorhanden.');
        return found[0].value;
    }
    async verify(b, expected) {
        let last;
        for (let i = 0; i < 3; i++) {
            if (i) await new Promise((resolve) => setTimeout(resolve, 180));
            last = await this.readBinding(b);
            if (last === expected) return;
        }
        throw new Error('Rücklesen weicht ab: erwartet ' + expected + ', erhalten ' + last);
    }
    async mainValues(ids) {
        if (!this.mainSink) throw new Error('Audio control unavailable');
        const rows = array(await this.call(this.command, 'getListMainSinkSoundProperties',
            { sinkID: this.mainSink }), 'listSoundProperties');
        const values = {};
        for (const id of ids) {
            const matches = rows.filter(p => p.type === this.mainBindings[id].key);
            if (matches.length === 1 && C.rawValue(matches[0].value)) values[id] = matches[0].value;
        }
        return values;
    }
    async mainDifferences(expected) {
        // Never assemble a successful curve from mutually inconsistent samples.
        const ids = Object.keys(expected);
        for (let i = 0; i < 3; i++) {
            if (i) await new Promise(resolve => setTimeout(resolve, 180));
            const values = await this.mainValues(ids);
            const different = ids.filter(id => values[id] !== expected[id]);
            if (!different.length || i === 2) return different;
        }
    }
    async apply(bindings, draft, base) {
        if (this.writing) throw new Error('Übernahme läuft bereits.');
        const ids = Object.keys(draft), seen = {};
        if (!ids.length) return { count: 0 };
        for (const id of ids) {
            const b = bindings[id], value = draft[id];
            if (!C.validBinding(b) || b.control !== id || seen[b.id] || !C.rawValue(value) || value < b.low || value > b.high || !C.rawValue(base[id])) throw new Error('Ungültige Reglerzuordnung oder Werte.');
            if (this.mainBindings && (!this.mainBindings[id] || this.mainBindings[id].id !== b.id)) throw new Error('Audio control unavailable');
            seen[b.id] = true;
        }
        this.writing = true;
        const originals = {}, attempted = [];
        try {
            // Validate every target and check external edits before the first mutation.
            const initial = this.mainBindings ? await this.mainValues(Object.keys(this.mainBindings)) : null;
            for (const id of ids) {
                const b = bindings[id], raw = initial ? initial[id] : await this.readBinding(b);
                if (raw < b.low || raw > b.high || raw !== base[id]) throw new Error('Klang wurde außerhalb der App verändert. Neu lesen und erneut einstellen.');
                originals[id] = raw;
            }
            // A tone change can also move bands outside the requested set.
            // Observe them for rollback diagnostics, without adding write targets.
            if (this.mainBindings && (ids.includes('bass') || ids.includes('treble'))) {
                for (const id of Object.keys(this.mainBindings)) {
                    const b = this.mainBindings[id];
                    if (b.key < 6 || b.key > 12 || ids.includes(id) || !C.validBinding(b)) continue;
                    if (initial[id] !== undefined) originals[id] = initial[id];
                }
            }
            const beforeWrite = this.mainBindings ? await this.mainValues(ids) : null;
            if (beforeWrite && ids.some(id => beforeWrite[id] !== originals[id]))
                throw new Error('Klang wurde außerhalb der App verändert. Neu lesen und erneut einstellen.');
            for (const id of ids) {
                // Earlier tone writes can change other controls, even when their original value matched.
                const current = beforeWrite && !attempted.length ? beforeWrite[id] : await this.readBinding(bindings[id]);
                if (current === draft[id]) continue;
                attempted.push(id); // A timed-out write might still have reached the provider.
                await this.writePoint(bindings[id], draft[id]);
                await this.verify(bindings[id], draft[id]);
            }
            // Recheck the entire set: a later write can modify an earlier coupled property.
            if (this.mainBindings) {
                const different = await this.mainDifferences(draft);
                if (different.length) throw new Error('Rücklesen weicht ab: ' + different.join(', '));
            } else {
                for (const id of ids) await this.verify(bindings[id], draft[id]);
            }
            return { count: attempted.length };
        } catch (e) {
            const failed = [];
            // A rejected request may not have changed anything. Never write unattempted
            // controls on failure. A fresh read below also catches late changes.
            for (const id of attempted) {
                try {
                    if (await this.readBinding(bindings[id]) !== originals[id])
                        await this.writePoint(bindings[id], originals[id]);
                } catch (restoreError) { this.note(restoreError); }
            }
            if (attempted.length && this.mainBindings) {
                try { failed.push(...await this.mainDifferences(originals)); }
                catch (restoreError) { failed.push(...Object.keys(originals)); this.note(restoreError); }
            } else if (attempted.length) {
                for (const id of ids) {
                    try { await this.verify(bindings[id], originals[id]); }
                    catch (restoreError) { failed.push(id); this.note(restoreError); }
                }
            }
            const error = new Error(String(e.message || e) + (attempted.length ? failed.length ? ' Wiederherstellung unbestätigt: ' + failed.join(', ') : ' Vorherige Werte wiederhergestellt.' : ''));
            error.rollbackFailed = failed;
            error.rollbackChecked = attempted.length > 0;
            this.note(error); throw error;
        } finally { this.writing = false; }
    }
}
module.exports = { Audio, COMMAND, CAREQ, checked };
