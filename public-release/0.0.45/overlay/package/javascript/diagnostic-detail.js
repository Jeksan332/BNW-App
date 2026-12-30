'use strict';
// Pure, bounded field extraction. No raw exceptions, args, URLs, paths, IDs, values or data are emitted.
const fs=require('fs'),path=require('path');
const words=new Set(('a an the to of in on for by from with without not no none is are was were be been can cannot could unable failed fail failure error exception invalid malformed missing undefined null unexpected unsupported permission denied forbidden unauthorized unavailable uninitialized initialize initialized initialization init ready readiness timeout timed out expired cancelled canceled rejected rejection refused connected disconnected connection connect disconnect open close state starting start started launch lifecycle phase proxy service interface method object property function constructor module require found resource resources bundle handle file directory path read write parse parsing json xml description application applicationid applet appletid appid app appname user domain entry entrypoint entrypoints uuid id wrong unknown already exists registered register registration active status rhmi hmi remote remotehmi remotehmiapplication resourcebundle resourcemanager stringbundle visibility visible screen display variant variantgroup ui uidescription component componentid container map mapped mapping configuration config coding sdk oap onlineapp mainapp controller oapcontroller appstart appstatus privateentrypoint heartbeat someip joynr certification certmgr keychain certificate access acl security policy provider consumer event subscribe subscription listener promise callback result response returned received request empty value number string boolean type mismatch expected actual same different duplicate internal external local native backend foreground background entry_point config_state autostart bookmark lum joynr_wake_up_on_call start_widget_data_request invalid_uuid invalid_componentid invalid_value not_ready permission_denied resource_error eacces eperm enoent eio eisdir enotdir enospc etimedout econnrefused econnreset epipe module_not_found err_invalid_arg_type true false').split(' '));
const flags=[['MISSING_FILE',/no such file|enoent|file (?:is )?(?:missing|not found)|cannot find (?:file|module)/i],['ACCESS_DENIED',/permission|access denied|forbidden|unauthorized|eacces|eperm/i],['RHMI',/\brhmi\b|remotehmi|resourcebundle|resourcemanager|stringbundle|uidescription|applet/i],['ENTRY',/entry\s*point|entrypoint|invalid_uuid/i],['CERT',/certification|certmgr|keychain|certificate/i],['PROXY',/proxy|someip|joynr|service|interface/i],['ARG',/arg(?:ument)?s?|parameter|domain/i],['NOT_READY',/not ready|uninitiali[sz]ed|not initiali[sz]ed/i],['TIMEOUT',/time(?:d?\s*out|out)|etimedout/i],['BAD_FORMAT',/parse|json|xml|malformed|syntax|invalid format/i],['TYPE',/typeerror|not a function|undefined|null|constructor/i],['CONNECTION',/connect|socket|econn|epipe/i],['DUPLICATE',/already|duplicate|exists/i],['RESOURCE',/resource|bundle|handle|file|path|directory/i]];
function safe(o,k){try{return o&&o[k];}catch(_){return null;}}
function errorDetail(e){
  if(!e)return '';
  const raw=safe(e,'message');const msg=typeof raw==='string'?raw.slice(0,2000):'';
  // Mask whole paths, URL-like material, address/UUID-like strings and opaque quoted values before keyword extraction.
  const clean=msg.replace(/https?:\/\/[^\s]+|(?:[A-Za-z]:)?[\\/][^\s]+|(?:\d{1,3}\.){3}\d{1,3}|[0-9a-f]{8}-[0-9a-f-]{20,}|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|['"`][^'"`]*['"`]/gi,' <masked> ');
  const cats=flags.filter(x=>x[1].test(clean)).map(x=>x[0]);
  const tokens=(clean.toLowerCase().match(/[a-z_]+/g)||[]).slice(0,120).map(x=>words.has(x)?x:'_');
  const compact=tokens.filter((x,i)=>x!=='_'||i===0||tokens[i-1]!=='_').slice(0,26).join('.');
  const code=safe(e,'code'),errno=safe(e,'errno');
  return ' cause='+(cats.join('+')||'UNCLASSIFIED')+' msg='+ (compact||'EMPTY')+(Number.isInteger(code)&&Math.abs(code)<=65535?' numericCode='+code:'')+(Number.isInteger(errno)&&Math.abs(errno)<=65535?' errno='+errno:'');
}
const launchReasons=new Set(['ENTRY_POINT','BOOKMARK','LUM','CONFIG_STATE','AUTOSTART','BACKEND','JOYNR_WAKE_UP_ON_CALL','START_WIDGET_DATA_REQUEST','UNKNOWN']);
function appDetail(app){
 const value=safe(app,'startReason');const label=typeof value==='string'?value:safe(value,'name');const reason=launchReasons.has(label)?label:'OTHER';
 return ' reason='+reason+' rhmi='+(safe(app,'rhmiApplication')?1:0)+' start='+(typeof safe(app,'start')==='function'?1:0)+' active='+(typeof safe(app,'registerActive')==='function'?1:0)+' init='+(typeof safe(app,'initialized')==='function'?1:0)+' entry='+(typeof safe(app,'getEntryPoints')==='function'?1:0);
}
function preflightDetail(){
 const root=path.resolve(__dirname,'..','..'),source=path.resolve(__dirname,'..');
 const layout=path.basename(source)==='source'&&path.basename(__dirname)==='javascript';
 // Only the fixed app-local lexical tree. Do not follow a static symlink in
 // any ancestor or final component. Cached checks are local to this report;
 // this is not an atomic openat-based traversal.
 const directories=Object.create(null);
 function directory(dir,depth){
   if(!layout||depth>16)return false;
   if(Object.prototype.hasOwnProperty.call(directories,dir))return directories[dir];
   const parent=path.dirname(dir);
   if(parent===dir)return true;
   if(!directory(parent,depth+1))return directories[dir]=false;
   try{const st=fs.lstatSync(dir);return directories[dir]=st.isDirectory()&&!st.isSymbolicLink();}
   catch(_){return directories[dir]=false;}
 }
 function file(dir,name){
   if(!directory(dir,0))return null;
   try{const st=fs.lstatSync(path.join(dir,name));return st.isFile()&&!st.isSymbolicLink()?st:null;}catch(_){return null;}
 }
 function readJson(dir,name,limit){
   const initial=file(dir,name);
   if(!initial||initial.size<1||initial.size>limit)return null;
   const c=fs.constants;
   if(!c||typeof c.O_NOFOLLOW!=='number'||typeof c.O_NONBLOCK!=='number')return null;
   let fd;
   try{
     fd=fs.openSync(path.join(dir,name),c.O_RDONLY|c.O_NOFOLLOW|c.O_NONBLOCK);
     const st=fs.fstatSync(fd);
     if(!st.isFile()||st.size<1||st.size>limit||st.dev!==initial.dev||st.ino!==initial.ino||st.size!==initial.size)return null;
     const bytes=Buffer.alloc(st.size);let at=0;
     while(at<bytes.length){const n=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!Number.isInteger(n)||n<=0||n>bytes.length-at)return null;at+=n;}
     const after=fs.fstatSync(fd);
     if(after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs)return null;
     return JSON.parse(bytes.toString('utf8'));
   }catch(_){return null;}
   finally{if(fd!==undefined)try{fs.closeSync(fd);}catch(_){}}
 }
 const hasFile=(dir,name)=>file(dir,name)?1:0;
 const hasDir=(dir,name)=>directory(path.join(dir,name),0)?1:0;
 const describe=(dir)=>{const value=readJson(path.join(dir,'rhmiData'),'application.json',65536);const a=value&&value.application;if(!a||typeof a!=='object')return 'UNREADABLE';return (Array.isArray(a.entryPoints)&&a.entryPoints.length<=64?a.entryPoints.length:'OTHER')+':'+(Number.isInteger(a.appletId)?1:0);};
 const args=process.argv.slice(2,32); const has=name=>args.some(x=>x===name||x.indexOf(name+'=')===0)?1:0;
 const runnerKind=()=>{const b=readJson(__dirname,'build.json',32768);if(!b||typeof b!=='object'||Array.isArray(b))return 'UNKNOWN';const m=b.main;if(!m)return 'UNDECLARED';if(m.path!=='javascript/runner.js'||typeof m.from!=='string')return 'OTHER';return m.from==='loader'?'FALLBACK':m.from.indexOf(':')>0?'DONOR':'OTHER';};
 const cwdKind=()=>{try{const p=process.cwd();return p===path.join(root,'data')?'DATA':p===source?'SOURCE':p===__dirname?'JS':p===root?'HOME':'OTHER';}catch(_){return 'UNKNOWN';}};
 return ' entryMode='+runnerKind()+' cwd='+cwdKind()+' pkg='+hasFile(source,'package.json')+' runnerConfig='+hasFile(__dirname,'runnerConfig.json')+' configBase='+hasFile(path.join(source,'config'),'base.json')+' bundle='+hasFile(__dirname,'app.js')+' data='+hasDir(root,'data')+' homeRhmi='+hasDir(root,'rhmiData')+' sourceRhmi='+hasDir(source,'rhmiData')+' manifest='+hasFile(source,'manifest.json')+' homeApp='+describe(root)+' sourceApp='+describe(source)+' entryDomainArg='+has('--entryPointDomain')+' entryUuidArg='+has('--entryPointUuid')+require('./someip-interface-detail').preflight();
}
module.exports={errorDetail,appDetail,preflightDetail};
