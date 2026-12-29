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
 const exists=(dir,name)=>{try{return fs.existsSync(path.join(dir,name))?1:0;}catch(_){return 0;}};
 const describe=(dir)=>{try{const a=JSON.parse(fs.readFileSync(path.join(dir,'rhmiData','application.json'),'utf8')).application;return (a&&Array.isArray(a.entryPoints)&&a.entryPoints.length<=64?a.entryPoints.length:'OTHER')+':'+(a&&Number.isInteger(a.appletId)?1:0);}catch(_){return 'UNREADABLE';}};
 const args=process.argv.slice(2,32); const has=name=>args.some(x=>x===name||x.indexOf(name+'=')===0)?1:0;
 return ' bundle='+exists(__dirname,'app.js')+' data='+exists(root,'data')+' homeRhmi='+exists(root,'rhmiData')+' sourceRhmi='+exists(source,'rhmiData')+' manifest='+exists(source,'manifest.json')+' homeApp='+describe(root)+' sourceApp='+describe(source)+' entryDomainArg='+has('--entryPointDomain')+' entryUuidArg='+has('--entryPointUuid');
}
module.exports={errorDetail,appDetail,preflightDetail};
