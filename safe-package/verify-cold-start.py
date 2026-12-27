#!/usr/bin/env python3
"""Offline verification. Requires Node 8.16.2 (x86-64), a current Node, Python 3.9+.
The OAP/RHMI and AudioManager services are test doubles, NOT an ID8/MGU21 emulator.
No download, car, user credentials or external network needed, no deployment.
"""
import argparse, concurrent.futures, hashlib, json, os, pathlib, shutil, subprocess as S, tarfile, tempfile
p=argparse.ArgumentParser()
for v in ('node8','baseline','candidate','out'):p.add_argument('--'+v,required=True,type=pathlib.Path)
p.add_argument('--node',default='node')
a=p.parse_args()
r=pathlib.Path(__file__).resolve().parents[1]
n=a.node8.resolve();base=a.baseline.resolve();cand=a.candidate.resolve();out=a.out.resolve()
out.mkdir(parents=True,exist_ok=False)
if S.check_output([n,'-p',"process.version+' '+process.arch"],text=True).strip()!='v8.16.2 x64': raise SystemExit('requires Node v8.16.2 x64')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def unpack(tgz,stage):
 with tarfile.open(tgz,'r:gz') as t:
  names=set()
  for m in t:
   f=pathlib.PurePosixPath(m.name)
   if not m.isfile() or not f.parts or f.parts[0]!='package' or len(f.parts)<2 or '..' in f.parts or m.name in names:raise ValueError('unexpected member')
   names.add(m.name)
   fn=stage/'source'/pathlib.Path(*f.parts[1:]);fn.parent.mkdir(parents=True,exist_ok=True)
   with fn.open('xb') as w:shutil.copyfileobj(t.extractfile(m),w)
 (stage/'data').mkdir()
def run(cmd,cwd,timeout=70):
 return S.run(list(map(str,cmd)),cwd=cwd,env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1'),stdout=S.PIPE,stderr=S.STDOUT,text=True,timeout=timeout)
bad={'frozen-logger':"Cannot assign to read only property", 'delayed-active':'expected 1 screen opens, got 0','retry-init':'expected 1 screen opens, got 0','slow-cold':'expected 1 screen opens, got 0'}
scenarios=list(bad)+['cold-background','cold-cancel','deny-init','deny-active','retry-active','expired-cold']
jobs=[('baseline','ID8',s) for s in list(bad)+['cold-background','cold-cancel','deny-init']]+[('candidate',f,s) for s in scenarios for f in ['ID7','ID8']]
# Overlap the two long cold caps with the quicker cases to limit wall-clock time.
jobs.sort(key=lambda t:(0 if t[2]=='expired-cold' else 1))
def job(t):
 typ,fam,sc=t;label='.'.join(t)
 with tempfile.TemporaryDirectory(prefix='oap-') as tmp:
  h=pathlib.Path(tmp);unpack(base if typ=='baseline' else cand,h)
  q=run([n,r/'safe-package/test-cold-tile.js',h/'source',fam,sc],h)
  is_control=typ=='baseline' and sc in bad
  stages=None
  if typ=='candidate':
   trace=json.loads((h/'data/eq-startup-v1.json').read_text());stages=[x['stage'] for x in trace['steps']]
  good=(q.returncode==1 and bad[sc] in q.stdout) if is_control else q.returncode==0
  if stages is not None:
   required=['JS_ENTERED','SDK_LOADED','SDK_CONSTRUCTED','SDK_START_REQUESTED']
   if sc=='cold-cancel':required+=['SHUTDOWN']
   else:required+=['SDK_START_SETTLED','NATIVE_MODEL_READY']
   if sc in ('deny-init','deny-active'):required+=['ACK_DENIED']
   elif sc!='cold-cancel':required+=['INITIALIZED']
   pos=sc in list(bad)+['retry-active']
   good=good and all(x in stages for x in required) and (('OPEN_ACCEPTED' in stages)==pos)
  line=q.stdout.strip().splitlines()[-1]
  return label,{'ok':good,'returncode':q.returncode,'baseline_defect_control':is_control,'observed':line,'boot_stages':stages}
report={'baseline_sha256':sha(base),'candidate_sha256':sha(cand),'candidate_bytes':cand.stat().st_size,
 'host':'Linux x86_64; Node 8.16.2 x64 cold-start matrix; Node '+S.check_output([a.node,'-p','process.version'],text=True).strip()+' broader source/host integration tests',
 'native_MGU21':False,'public_release':False,'cases':{}}
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
 for k,v in pool.map(job,jobs):
  report['cases'][k]=v;print(('PASS' if v['ok'] else 'FAIL'),k,flush=True)
with tempfile.TemporaryDirectory(prefix='oap-integration-') as tmp:
 h=pathlib.Path(tmp);unpack(cand,h)
 def add(label,args):
  q=run(args,h)
  report['cases'][label]={'ok':q.returncode==0,'returncode':q.returncode,'observed':q.stdout.strip()[-1200:].replace(tmp,'<temporary>')};print(('PASS' if q.returncode==0 else 'FAIL'),label,flush=True)
 add('unit.source',[a.node,'--test','--test-concurrency=1',*sorted((r/'test').glob('*.test.js')),r/'safe-package/audio-access.test.js'])
 add('integration.software_eq',[a.node,r/'safe-package/test-package.js',h])
 for fam in ('ID7','ID8'):add('contract.'+fam,[a.node,r/'safe-package/test-startup-contract.js',h/'source',fam])
 add('syntax.all_shipped_js',[n,'-e',"""var fs=require('fs'),p=require('path'),vm=require('vm'),M=require('module'),i=0;function walk(d){fs.readdirSync(d).forEach(function(f){var a=p.join(d,f);if(fs.statSync(a).isDirectory())walk(a);else if(/\\.js$/.test(f)){new vm.Script(M.wrap(fs.readFileSync(a,'utf8')));i++}})}walk(process.argv[1]);if(i<20)throw Error('missing scripts');console.log(i+' scripts parsed');""",h/'source/javascript'])
 # No oap-sdk installed: make runtime distinction visible, do not claim a launched app.
 (h/'data/eq-startup-v1.json').unlink(missing_ok=True)
 q=run([n,'-e',"require(process.argv[1])",h/'source'],h)
 tr=json.loads((h/'data/eq-startup-v1.json').read_text());stages=[s['stage'] for s in tr['steps']]
 report['cases']['no_sdk.fail_closed']={'ok':q.returncode==0 and stages==['JS_ENTERED','SDK_UNAVAILABLE'],'returncode':q.returncode,'boot_stages':stages}
report['pass']=sum(v['ok'] for v in report['cases'].values());report['total']=len(report['cases'])
(out/'matrix.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print(f"{report['pass']}/{report['total']} groups; native MGU21 NOT tested",flush=True)
raise SystemExit(0 if report['pass']==report['total'] else 1)
