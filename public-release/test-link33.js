const fs=require('fs'),p=require('path'),assert=require('assert');
const upstream=process.argv[2],source=process.argv[3],out=process.argv[4];
const l=require(p.join(upstream,'tools/oap_link.js')), d=require(p.join(upstream,'tools/test/synthetic_donor.js'));
let b=d.bundle();
const a='exports.OnlineApp=OnlineApp;exports.SDKError=err.SDKError;';assert(b.includes(a));b=b.replace(a,'module.exports=global.__eqSdkFixture.OnlineApp;');
const c='exports.getLogger=function(){return{info:function(){}}};exports.sep=path.sep;';assert(b.includes(c));b=b.replace(c,'module.exports=global.__eqSdkFixture.logging;');
const donor=p.join(p.dirname(out),'synthetic-donor-'+p.basename(out)+'.tgz'); const pack=require(p.join(upstream,'tools/oap_pack.js')); const files=[{name:'javascript/app.js',data:Buffer.from(b),mode:420},{name:'javascript/entry.js',data:Buffer.from(d.ENTRY),mode:420},{name:'package.json',data:Buffer.from(JSON.stringify({name:'donor_app',version:'1.0.0',main:'javascript/entry.js',dependencies:{'oap-sdk':'24.10.2'}})),mode:420}];fs.writeFileSync(donor,pack.tgz(files,1700000000));
const m=l.readManifest(source);assert.deepStrictEqual(m.mguHmi,['ID7','ID8']);
const r=l.build(source,out,{donors:[donor],epoch:1700000000});assert(r.moduleCount>2);assert(r.entry&&r.entry.indexOf('donor_app@')===0,JSON.stringify(r));console.log(JSON.stringify({version:m.version,moduleCount:r.moduleCount,donor:r.donor}));
