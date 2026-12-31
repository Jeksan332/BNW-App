'use strict';
// One synchronous, process-local handoff through Node's ordinary module cache.
// A linked module's global object may differ from the runtime's global object.
let pending = null;
function offer(sdk) {
    if (pending !== null) throw new Error('SDK handoff already pending');
    if (!sdk || typeof sdk.OnlineApp !== 'function' || !sdk.logging ||
        typeof sdk.logging.getSDKLogger !== 'function') throw new Error('invalid SDK handoff');
    pending = sdk;
}
function take() {
    if (pending === null) throw new Error('SDK handoff unavailable');
    const sdk = pending;
    pending = null;
    return sdk;
}
function clear() { pending = null; }
module.exports = {offer, take, clear};
