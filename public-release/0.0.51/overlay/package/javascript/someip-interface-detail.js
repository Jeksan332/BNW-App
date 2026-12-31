'use strict';
// Own-application path diagnosis only. A fixed, public interface-name table
// supplies the log labels and the only filenames that may be probed.
// No caller-controlled path is opened, read, traversed, or emitted.
const fs=require('fs');
const path=require('path');
const source=path.resolve(__dirname,'..');
const home=path.resolve(source,'..');
const definitions=[
 ['WAKE_ON_DEMAND','de_bmw_infotainment_telematic_oap_WakeUpOnDemand'],
 ['WOD_CONTROL','de_bmw_infotainment_telematic_oap_WodControl'],
 ['PRIVATE_ENTRY_POINT_2','de_bmw_infotainment_telematic_oap_PrivateEntryPoint2'],
 ['APP_BOOKMARKS','de_bmw_infotainment_telematic_oap_AppBookmarks'],
 ['APP_STATUS','de_bmw_infotainment_telematic_oap_AppStatus'],
 ['OAP_CONTROLLER','de_bmw_infotainment_telematic_oapcontroller_OAPController'],
 ['RESOURCE_MANAGER_2','de_bmw_infotainment_hmi_resourcemanagement2_ResourceManager2'],
 ['REMOTE_HMI_2','de_bmw_infotainment_hmi_remote2_RemoteHmi2'],
 ['USE_CASE_CONTEXT','de_bmw_infotainment_hmi_usecasemanagement_UseCaseContext'],
 ['PRIVATE_ENTRY_POINT','de_bmw_infotainment_telematic_oap_PrivateEntryPoint'],
 ['RESOURCE_MANAGER','de_bmw_infotainment_hmi_resourcemanagement_ResourceManager'],
 ['REMOTE_HMI','de_bmw_infotainment_hmi_remote_RemoteHmi'],
 ['REMOTE_HMI_APP_2','de_bmw_infotainment_hmi_remote2_RemoteHmiApplication2'],
 ['RESOURCE_BUNDLE_2','de_bmw_infotainment_hmi_resourcemanagement2_ResourceBundle2'],
 ['STRING_BUNDLE_2','de_bmw_infotainment_hmi_resourcemanagement2_StringBundle2'],
 ['ENTRY_POINT_2','de_bmw_infotainment_hmi_entrypoint2_EntryPoint2'],
 ['ENTRY_POINT_MANAGER_2','de_bmw_infotainment_hmi_entrypoint2_EntryPointManager2'],
 ['HMI_CONTEXT_2','de_bmw_infotainment_hmi_hmicontext2_HMIContext2'],
 ['PROVISIONING','de_bmw_infotainment_telematic_provisioning_Provisioning'],
 ['CERTIFICATION','de_bmw_infotainment_certification_Certification'],
 ['SESSION_MANAGER','de_bmw_infotainment_personalization_SessionManager']
];
const names=Object.create(null);
definitions.forEach(function (item){names[item[1]+'.json']=item[0];});
const probeCount=definitions.length;
const homePrefix=path.join(home,'someipInterfaces')+'/';
const sourcePrefix=path.join(source,'someipInterfaces')+'/';
function pathLabel(full){
 if(typeof full!=='string'||full.length>512||path.resolve(full)!==full)return '';
 const prefix=full.indexOf(sourcePrefix)===0?sourcePrefix:full.indexOf(homePrefix)===0?homePrefix:'';
 if(!prefix)return '';
 const file=full.slice(prefix.length);
 if(!file||file.indexOf('/')>=0||file.indexOf('\\')>=0||/[\x00-\x1f\x7f]/.test(file)||!file.endsWith('.json'))return '';
 const name=Object.prototype.hasOwnProperty.call(names,file)?names[file]:'OTHER';
 return (prefix===sourcePrefix?'SOURCE_':'HOME_')+name;
}
function classifications(raw, candidates){
 const labels=[];
 const add=function(p){const label=pathLabel(p);if(label&&labels.indexOf(label)<0)labels.push(label);};
 if(typeof raw==='string'){
  const re=/(?:open|stat|access|readlink|lstat|scandir|realpath)\s+(['"])([^'"\r\n]{1,512})\1/gi;
  let m;while((m=re.exec(raw.slice(0,12000)))!==null){add(m[2]);if(labels.length>=12)break;}
 }
 if(Array.isArray(candidates))candidates.slice(0,5).forEach(function(p){if(labels.length<12)add(p);});
 return labels;
}
// Compact readable, missing, denied, other, error categories. Never read a
// file's bytes or enumerate a directory. Reject symlinks/nonregular files.
// The home and source are the native application directories derived above.
function problem(e){
 const code=e&&e.code;
 return code==='ENOENT'?'M':code==='EACCES'||code==='EPERM'?'D':code==='ENOTDIR'||code==='ELOOP'?'O':'E';
}
function directory(where){
 try{const st=fs.lstatSync(where);return st.isDirectory()&&!st.isSymbolicLink()?'R':'O';}
 catch(e){return problem(e);}
}
// Verify the fixed ancestor chain from the filesystem root to the app
// home, top-down and without directory enumeration. This prevents a parent
// symlink from being followed by the subsequent app-local lstat/access checks.
function directoryChain(where){
 const parsed=path.parse(where);
 const parts=where.slice(parsed.root.length).split(path.sep).filter(Boolean);
 if(!parsed.root||!parts.length||parts.length>16)return 'O';
 let at=parsed.root;
 for(let i=0;i<parts.length;i++){
  at=path.join(at,parts[i]);
  const status=directory(at);
  if(status!=='R')return status;
 }
 return 'R';
}
function check(where,start){
 if(start!=='R')return start.repeat(probeCount);
 const dir=path.join(where,'someipInterfaces');
 const status=directory(dir);
 if(status!=='R')return status.repeat(probeCount);
 return definitions.slice(0,probeCount).map(function(item){
  const filename=path.join(dir,item[1]+'.json');
  try{const st=fs.lstatSync(filename);if(!st.isFile()||st.isSymbolicLink())return 'O';fs.accessSync(filename,fs.constants.R_OK);return 'R';}
  catch(e){return problem(e);}
 }).join('');
}
function preflight(){
 // Restrict probes to the native application's lexical home/source, disable
 // these extra stat calls on an unexpected module-directory layout.
 if(path.basename(source)!=='source')return ' ifProbe=NA';
 const status=directoryChain(home);
 // If the app home or any ancestor is inaccessible/nonregular, do not
 // attempt either subtree. In particular never traverse a home symlink.
 if(status!=='R')return ' ifHome='+status.repeat(probeCount)+' ifSource='+status.repeat(probeCount);
 return ' ifHome='+check(home,status)+' ifSource='+check(source,directory(source));
}
module.exports={classifications:classifications,preflight:preflight};
