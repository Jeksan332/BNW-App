'use strict';
const assert = require('assert');
const {reader,GONG} = require('../apps/getproger_eq_config/gong');
const spec = require('../apps/getproger_eq_config/app.json').signals[GONG];
assert(spec._optional);
assert.deepStrictEqual(spec._methods,['getAllSampleSets']);
assert.strictEqual(spec.sampleSetStatus,'r');
const row = {sample:0,sampleName:'Set A'};
let count=0, list=[row], status={sample:'SET1',sampleName:'Set A'};
const calls=[];
const proxy={
    async getValue(name,timeout){
        calls.push(name);assert.strictEqual(name,'sampleSetStatus');assert.strictEqual(timeout,3000);
        return status;
    }
};
const read=reader({
    async proxy(name,instance){
        assert.strictEqual(name,GONG);assert.strictEqual(instance,'1');
        if(++count===1)throw Error('offline');
        return proxy;
    },
    async call(p,name,args,timeout){
        calls.push(name);assert.strictEqual(p,proxy);assert.strictEqual(name,'getAllSampleSets');
        assert.deepStrictEqual(args,{});assert.strictEqual(timeout,3000);
        return {listSampleNames:list};
    }
});
(async()=>{
    assert.strictEqual(count,0);
    await assert.rejects(read(),/offline/);
    const first=read();assert.strictEqual(first,read());
    assert.deepStrictEqual((await first).active,{id:0,name:'Set A'});
    assert.deepStrictEqual(calls,['getAllSampleSets','sampleSetStatus']);
    list=[row,row];assert.strictEqual((await read()).active,null);
    list=[];assert.strictEqual((await read()).active,null);
    list=[row];status.sampleName='Other';assert.strictEqual((await read()).active,null);
    assert.strictEqual(count,2);
    status.sample='SET6';await assert.rejects(read(),/Invalid/);
    list=Array(51).fill(row);await assert.rejects(read(),/Invalid/);
    console.log('PASS optional read-only GongPlayer, retry, enum, duplicate and mismatched sets');
})().catch(e=>{console.error(e);process.exitCode=1;});
