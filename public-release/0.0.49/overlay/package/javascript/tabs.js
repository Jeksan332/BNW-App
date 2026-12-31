'use strict';
const labels = ['Profiles', 'Scene', 'Presets', 'Surround', 'Settings', 'About', 'M Spectrum'];
function entries(audioType,showSpectrum) {
    const result = audioType === 'stereo' ? ['Profiles', 'Scene', 'Presets', 'Settings', 'About', 'M Spectrum'] : labels.slice();
    return showSpectrum === true ? result : result.slice(0,-1);
}
module.exports = { labels, entries };
