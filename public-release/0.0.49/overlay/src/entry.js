'use strict';
// Executed inside the SDK bundle by the standard locally supplied OAP runner.
// Resolve only our two fixed app modules from the native entry point's directory.
const path=require('path');
const dir=path.dirname(path.resolve(process.argv[1]));
if(path.basename(dir)!=='javascript')throw new Error('unexpected app runner directory');
const report=require(path.join(dir,'diagnostics.js')).report;
report('SDK_BOOT_START');
try {
 const online=require('oap-sdk/src/core/OnlineApp.js');
 const loggingModule=require('oap-sdk/src/logging/logging');
 const OnlineApp=typeof online==='function'?online:online.OnlineApp;
 const logging=typeof loggingModule.getSDKLogger==='function'?loggingModule:loggingModule.logging;
 if(typeof OnlineApp!=='function'||!logging||typeof logging.getSDKLogger!=='function')throw new Error('incompatible local OAP SDK exports');
 const bridge=require(path.join(dir,'kit','sdk-bridge.js'));
 bridge.offer({OnlineApp,logging});
 report('SDK_BOOT_EXPORTS_READY');
 try{require(path.join(dir,'app-runtime.js'));report('SDK_BOOT_RUNTIME_LOADED');}
 finally{bridge.clear();}
}catch(e){report('SDK_BOOT_FAILED',e);throw e;}
