'use strict';
const assert=require('assert'),M=require('../apps/getproger_eq_config/profile-model');
const extra=require('../apps/getproger_eq_config/extra-presets');
for(const name of Object.keys(extra)){assert(M.names.includes(name));assert(M.valid(M.defaults(name)));const a=M.defaults(name);a.eq[0]=10;assert.notStrictEqual(M.defaults(name).eq[0],10);}
assert.deepStrictEqual(M.defaults('Flat').eq,[0,0,0,0,0,0,0]);
console.log('Extra presets passed');
