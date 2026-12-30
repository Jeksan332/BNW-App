'use strict';
const labels = ['Profiles', 'Scene', 'Presets', 'Surround', 'Settings', 'About', 'M Spectrum'];
function entries(audioType) {
    return audioType === 'stereo' ? ['Profiles', 'Scene', 'Presets', 'Settings', 'About', 'M Spectrum'] : labels.slice();
}
module.exports = { labels, entries };
