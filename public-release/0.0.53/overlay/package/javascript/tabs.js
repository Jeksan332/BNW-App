'use strict';
const labels = ['Profiles', 'Scene', 'Presets', 'Surround', 'Settings', 'Lyrics', 'About', 'M Spectrum'];
function entries(audioType,showSpectrum) {
    const result = audioType === 'stereo' ? ['Profiles', 'Scene', 'Presets', 'Settings', 'Lyrics', 'About', 'M Spectrum'] : labels.slice();
    return showSpectrum === true ? result : result.slice(0,-1);
}
module.exports = { labels, entries };
