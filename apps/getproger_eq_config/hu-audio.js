'use strict';
// Public build does not inspect native vehicle coding.
const systems=[];
const hex=v=>v.toString(16).padStart(2,'0').toUpperCase();
function read(){return {error:'HU coding inspection not included in public version'};}
module.exports={systems,hex,read};
