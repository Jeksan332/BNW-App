const fs=require('fs'),p=require('path'),assert=require('assert');
const upstream=process.argv[2],source=process.argv[3],out=process.argv[4];
const l=require(p.join(upstream,'tools/oap_link.js')), d=require(p.join(upstream,'tools/test/synthetic_donor.js'));
let b=d.bundle();
const a='exports.OnlineApp=OnlineApp;exports.SDKError=err.SDKError;';assert(b.includes(a));b=b.replace(a,'module.exports=global.__eqSdkFixture.OnlineApp;');
const c='exports.getLogger=function(){return{info:function(){}}};exports.sep=path.sep;';assert(b.includes(c));b=b.replace(c,'module.exports=global.__eqSdkFixture.logging;');
const donor=p.join(p.dirname(out),'synthetic-donor-'+p.basename(out)+'.js');fs.writeFileSync(donor,b);
const m=l.readManifest(source);assert.deepStrictEqual(m.mguHmi,['ID7','ID8']);
const r=l.build(source,out,{donors:[donor],epoch:1700000000});assert(r.moduleCount>2);console.log(JSON.stringify({version:m.version,moduleCount:r.moduleCount,donor:r.donor}));
