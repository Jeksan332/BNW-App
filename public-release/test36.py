#!/usr/bin/env python3
"""A/B of exact archives, real RHMI descriptors and synthetic MainApp/SDK. No vehicle."""
import argparse, concurrent.futures, json, pathlib, subprocess, tarfile, sys
HERE=pathlib.Path(__file__).resolve().parent
try: from test35 import JS, MODES, EXPECT
except ImportError:
 sys.path.insert(0,str(HERE/'eq/public-release')); from test35 import JS, MODES, EXPECT
js=JS.replace("this.startReason=['background','background-foreign'].includes(mode)?'CONFIG_STATE':'ENTRY_POINT';","this.startReason=['background','background-foreign','background-visible-snapshot','background-visible-no-rhmi'].includes(mode)?'CONFIG_STATE':'ENTRY_POINT';")
js=js.replace("getVisibilityData(){return {reason:this.startReason};}","getVisibilityData(){return {reason:mode==='visibility-other'?'OTHER_APP':mode==='visibility-config'?'CONFIG_STATE':['background-visible-snapshot','background-visible-no-rhmi'].includes(mode)?'ENTRY_POINT':this.startReason};}")
js=js.replace("getLastExecutedEntryPointUuid(){return this.startReason==='ENTRY_POINT'?uuid:null;}","getLastExecutedEntryPointUuid(){return this.startReason==='ENTRY_POINT'||mode==='background-visible-snapshot'?uuid:null;}")
js=js.replace("if(mode==='background')","if(['background','background-visible-no-rhmi'].includes(mode))")
js=js.replace("['no-rhmi','map-pending'].includes(mode)","['no-rhmi','map-pending','background-visible-no-rhmi'].includes(mode)")
extra={'visibility-other':(1,1),'visibility-config':(1,1),'background-visible-snapshot':(1,0),'background-visible-no-rhmi':(1,0)}
modes=MODES+list(extra); expected={**EXPECT,**extra}
def main():
 a=argparse.ArgumentParser();a.add_argument('--base',required=True,type=pathlib.Path);a.add_argument('--candidate',required=True,type=pathlib.Path);a.add_argument('--node',default='node');a.add_argument('--out',required=True,type=pathlib.Path);o=a.parse_args();jobs=[]
 for tag,archive in [('0.35',o.base),('0.36',o.candidate)]:
  with tarfile.open(archive) as t:
   src=t.extractfile('package/javascript/kit/mgu.js').read().decode()
   for hmi in ['ID7','ID8']:
    for mode in modes:
     jobs.append({'source':src,'spec':json.load(t.extractfile('package/javascript/kit/app-spec.json')),'desc':json.load(t.extractfile(f'package/rhmiData/uiDescriptions/{hmi}/uiDescription.json')),'appDesc':json.load(t.extractfile('package/rhmiData/application.json')),'version':tag,'hmi':hmi,'mode':mode})
 def run(j):
  r=subprocess.run([o.node,'-e',js],input=json.dumps(j),text=True,capture_output=True,timeout=12)
  if not r.stdout:return {**{k:j[k] for k in ('version','hmi','mode')},'error':r.stderr,'pass':False}
  row=json.loads(r.stdout.splitlines()[0]);row['pass']=(row['acks'],row['opens'])==expected[j['mode']] and row['foreign']==0 and row['impls']<=1;return row
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:out=list(pool.map(run,jobs))
 o.out.write_text(json.dumps(out,indent=2))
 for tag in ['0.35','0.36']:
  rows=[r for r in out if r['version']==tag];print(tag,sum(r['pass'] for r in rows),'/',len(rows));print('failed:',[(r['hmi'],r['mode'],r.get('acks'),r.get('opens'),r.get('error')) for r in rows if not r['pass']])
 assert all(r['pass'] for r in out if r['version']=='0.36')
 assert all(r['pass']==(r['mode'] not in extra) for r in out if r['version']=='0.35')
if __name__=='__main__':main()
