'use strict';
// Native methods below are strictly in-memory. No installed SDK, network, car or external service.
const test=require('node:test'),assert=require('node:assert/strict');
const {Entries,kind,readyModel}=require('../kit/runtime/entry-lifecycle');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waiting=()=>{let yes,no;const p=new Promise((r,j)=>{yes=r;no=j});return {p,yes,no}};
const until=async f=>{let n=0;while(!f()&&n++<100)await sleep(5);assert(f(),'test model never reached expected state')};
function env(ops={},limits={}){
 const n={map:0,open:0,accept:0},visible={on:false},log={info(){},warn(){}};
 const e=new Entries(['mine'],log,Object.assign({map:22,open:30,resources:12,window:440,delays:[12,20]},limits));
 e.attach({map(){n.map++;return ops.map&&ops.map()},open(){n.open++;return ops.open&&ops.open()},visible(){return visible.on},accept(){n.accept++;visible.on=true}});
 return {e,n,visible};
}
test('only own foreground intent, no open before initialized',async()=>{const {e,n}=env();assert.equal(e.ask('foreign'),false);e.ask('mine');await sleep(30);assert.equal(n.open,0);e.enable();await until(()=>n.accept===1);assert.equal(n.open,1);e.stop();});
test('late map wakes original tap with one underlying promise',async()=>{const m=waiting(),{e,n}=env({map:()=>m.p});e.ask('mine');e.enable();await sleep(75);for(let i=0;i<5;i++)e.ask('mine');assert.deepEqual(n,{map:1,open:0,accept:0});m.yes();await until(()=>n.accept===1);assert.equal(n.map,1);e.stop();});
test('expired mapping cannot reopen until a fresh authorized tap',async()=>{const m=waiting(),{e,n}=env({map:()=>m.p},{window:50});e.ask('mine');e.enable();await sleep(95);m.yes();await sleep(45);assert.equal(n.open,0);e.ask('mine');await until(()=>n.accept===1);assert.equal(n.map,1);e.stop();});
test('pending open is never duplicated, stale resolution on stop is not synthesized',async()=>{const o=waiting(),{e,n}=env({open:()=>o.p});e.ask('mine');e.enable();await until(()=>n.open===1);await sleep(52);for(let i=0;i<6;i++)e.ask('mine');assert.equal(n.open,1);e.stop();o.yes();await sleep(20);assert.equal(n.accept,0);});
test('only transient known errors retry and any explicit denial takes priority',async()=>{let fails=0;const {e,n}=env({open(){if(++fails<3)throw Error('INVALID_UUID');}});e.enable();e.ask('mine');await until(()=>n.accept===1);assert.equal(n.open,3);e.stop();assert.equal(kind(Error('INVALID_UUID: permission denied')),'denied');assert.equal(kind(Error('unexpected opaque error')),'permanent');});
test('denied mapping is not retried on later taps; other requests are not redirected',async()=>{const {e,n}=env({map(){throw Error('PERMISSION_DENIED')}});e.enable();e.ask('mine');await sleep(40);e.ask('mine');await sleep(40);assert.deepEqual(n,{map:1,open:0,accept:0});e.stop();});
test('ID8 native fallback must have a marker and every one of the four standard controls',()=>{const have=new Set(['MAIN','KIT_HMI_ID8','EQ_PAGE','EQ_BAND','EQ_MINUS','EQ_PLUS']);const api={on(){},mapEntryState(){},openEntryState(){},getByName(k){return have.has(k)}};assert(readyModel(api,'MAIN','MAIN_GFX'));have.delete('EQ_PLUS');assert(!readyModel(api,'MAIN','MAIN_GFX'));have.add('MAIN_GFX');assert(readyModel(api,'MAIN','MAIN_GFX'));});
