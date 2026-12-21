'use strict';
const assert=require('assert'),T=require('../apps/getproger_eq_config/tabs');
assert.deepStrictEqual(T.entries('harman'),['Profiles','Scene','Presets','Surround','Settings','About']);
assert.deepStrictEqual(T.entries('stereo'),['Profiles','Scene','Presets','Settings','About']);
assert.deepStrictEqual(T.entries('stereo',true),['Profiles','Scene','Presets','Settings','About']);
assert.deepStrictEqual(T.entries('harman',true),['Profiles','Scene','Presets','Surround','Settings','About']);
console.log('PASS audio type and debug navigation');
