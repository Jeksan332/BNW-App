'use strict';
// Local tempdir contains a real file and copy of the marker module, no Hu services.
const test=require('node:test'),assert=require('node:assert/strict'),os=require('os'),fs=require('fs'),path=require('path');
function env(){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bnw-mark-')),kit=path.join(tmp,'source/javascript/kit');
 fs.mkdirSync(kit,{recursive:true});
 const script=path.join(kit,'startup-trace.js');fs.copyFileSync(path.resolve(__dirname,'../kit/runtime/startup-trace.js'),script);
 const dir=path.join(tmp,'data'),file=path.join(dir,'eq-startup-v1.json');
 return {tmp,dir,file,mark:require(script).mark,end(){fs.rmSync(tmp,{recursive:true,force:true});}};
}
test('local app startup marker: fixed stage labels only, once, and no free-form data',()=>{
 const e=env();try{fs.mkdirSync(e.dir);
  e.mark('JS_ENTERED');e.mark('JS_ENTERED');e.mark('sensitive input');e.mark('SDK_UNAVAILABLE');
  const raw=fs.readFileSync(e.file,'utf8'),j=JSON.parse(raw);
  assert.deepEqual(j.steps.map(s=>s.stage),['JS_ENTERED','SDK_UNAVAILABLE']);
  assert.deepEqual(Object.keys(j).sort(),['schema','startedAt','steps']);
  assert(!raw.includes('sensitive'));assert(raw.length<4096);assert.equal(fs.statSync(e.file).mode&0o077,0);
 }finally{e.end();}
});
test('startup marker: missing data directory is not created and never makes startup fail',()=>{
 const e=env();try{assert.doesNotThrow(()=>e.mark('SDK_CONSTRUCTED'));assert(!fs.existsSync(e.dir));}finally{e.end();}
});
test('startup marker: never follow unrelated file or directory links',()=>{
 const e=env();try{const other=path.join(e.tmp,'other');fs.mkdirSync(other);const elsewhere=path.join(other,'eq-startup-v1.json');fs.writeFileSync(elsewhere,'unchanged');fs.symlinkSync(other,e.dir);
 e.mark('JS_ENTERED');assert.equal(fs.readFileSync(elsewhere,'utf8'),'unchanged');fs.unlinkSync(e.dir);
 fs.mkdirSync(e.dir);fs.symlinkSync(elsewhere,e.file);e.mark('SDK_CONSTRUCTED');assert.equal(fs.readFileSync(elsewhere,'utf8'),'unchanged');
 }finally{e.end();}
});
