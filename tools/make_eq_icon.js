'use strict';
// Repository-native icon: M-colour stripes and seven equalizer bars.
const fs = require('fs');
const path = require('path');
const {Canvas} = require('../kit/runtime/canvas');
const c = new Canvas(140, 140);
c.roundRect(2, 2, 136, 136, 22, '#09111d');
c.strokeRoundRect(3, 3, 134, 134, 21, 2, '#4d6177');
for (const [i, color] of ['#75bfff', '#1854a2', '#e9364b'].entries())
    c.convex([[17 + i * 18, 19], [29 + i * 18, 19], [18 + i * 18, 43], [6 + i * 18, 43]], color);
c.text('M', 104, 45, 28, '#f3f6fa', {font: 'bold', align: 'center'});
const heights = [30, 55, 75, 43, 62, 46, 31];
heights.forEach((h, i) => {
    const x = 20 + i * 17;
    c.roundRect(x, 112 - h, 9, h, 4, i === 3 ? '#f4f8ff' : '#50d9f5');
});
c.fillRect(18, 119, 106, 2, '#32617a');
fs.writeFileSync(path.join(__dirname, '../apps/getproger_eq_config/icon.png'), c.png(9));
