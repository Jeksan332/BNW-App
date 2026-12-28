'use strict';
const labels = ['Profiles', 'Scene', 'Presets', 'Surround', 'Settings', 'About'];
function entries(audioType) {
    return audioType === 'stereo' ? ['Profiles', 'Scene', 'Presets', 'Settings', 'About'] : labels.slice();
}
module.exports = { labels, entries };
