'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sample,monitor}=require('../apps/getproger_eq_config/volume');
test('wheel events update immediately and stale samples cannot replace a new group',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});
    const handlers={},shown=[],flush=()=>new Promise(resolve=>setImmediate(resolve));
    let group=2,finish,reads=0;
    const p={getValue:async()=>group};
    await monitor({
        proxy:async()=>p,on:async(_,name,fn)=>{handlers[name]=fn;},
        async call(_,method){
            if(method==='getGroupVolumeParameter')
                return {parameterKeyValues:[{key:0,value:0},{key:1,value:group===2?50:20}]};
            if(++reads===2)return new Promise(resolve=>{finish=resolve;});
            return {volume:group===2?24:7};
        }
    },v=>shown.push(v))();
    for(const volume of [25,26])handlers.groupVolumeChanged({volgroup:'VG_MEDIA',volume});
    handlers.groupVolumeChanged({volgroup:5,volume:17});
    assert.deepEqual(shown.map(v=>v.value),[24,25,26]);
    t.mock.timers.tick(120);await flush();
    group=5;handlers.currentVolGroup(5);
    finish({volume:24});await flush();
    assert.equal(shown.at(-1),null);
    t.mock.timers.tick(120);await flush();
    assert.deepEqual(shown.at(-1),{id:5,min:0,max:20,value:7});
    handlers.groupVolumeChanged({volgroup:5,volume:21});
    assert.equal(shown.at(-1),null);
});
test('active group and boundaries must agree',async()=>{
    let group='VG_MEDIA',end=2,volume=20,rows=[{key:1,value:60},{key:0,value:-20}];
    const p={getValue:async()=>group};
    const signals={async call(_,method,args){
        assert.equal(args.volgroup,'VG_MEDIA');
        if(method==='getGroupVolumeParameter'){
            assert.deepEqual(args.parameterKeys,['VG_MIN_VOL','VG_MAX_VOL']);
            return {parameterKeyValues:rows};
        }
        assert.equal(method,'getGroupVolume');group=end;return {volume};
    }};
    assert.deepEqual(await sample(signals,p),{id:2,min:-20,max:60,value:20});
    group='VG_MEDIA';end=5;assert.equal(await sample(signals,p),null);
    group='VG_MEDIA';end=2;volume=61;assert.equal(await sample(signals,p),null);
    group='VG_MEDIA';rows[1].key=1;assert.equal(await sample(signals,p),null);
    group=0;assert.equal(await sample(signals,p),null);
});
test('no provider falls back without blocking the EQ',async()=>{
    let shown;
    await monitor({proxy:async()=>{throw Error('offline');}},v=>{shown=v;})();
    assert.equal(shown,null);
});
