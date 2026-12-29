import os, json, shutil, pathlib, tempfile, subprocess, concurrent.futures
import argparse,tarfile
parser=argparse.ArgumentParser();parser.add_argument('--candidate',type=pathlib.Path,required=True);parser.add_argument('--upstream',type=pathlib.Path,required=True,action='append');parser.add_argument('--node',default='node');parser.add_argument('--out',type=pathlib.Path,required=True);a=parser.parse_args()
root=pathlib.Path(tempfile.mkdtemp(prefix='eq36-direct-'));node=a.node;HERE=pathlib.Path(__file__).resolve().parent
stages=[]
for i,up in enumerate(a.upstream):
 stage=root/('stage'+str(i));stage.mkdir()
 with tarfile.open(a.candidate) as tar:
  for m in tar:
   q=pathlib.PurePosixPath(m.name);assert m.isfile() and q.parts[0]=='package' and not q.is_absolute() and '..' not in q.parts
   dest=stage.joinpath(*q.parts[1:]);dest.parent.mkdir(parents=True,exist_ok=True);assert not dest.exists();dest.write_bytes(tar.extractfile(m).read())
 subprocess.run(['node',str(HERE/'direct-link37.js'),str(up.resolve()),str(stage),str(root/f'{i}.tgz')],check=True);stages.append(stage.name)
modes='tap empty-discovery frozen-log foreign duplicate map-denied active-denied init-denied reopen background cold-foreground cold-background-tap cold-late-active cold-late-hide cold-late-denied cold-initial-hidden cold-initial-unknown cold-double-hidden cold-sourced-hide cold-initial-then-hide cold-visible-then-hide sdk-event-pending sdk-double-event sdk-config-no-rhmi own-entry own-entry-denied own-entry-foreign open-invalid-once open-invalid-hide open-permission-denied'.split()
def run(j):
 sdk,hmi,m=j
 with tempfile.TemporaryDirectory(dir=root) as w:
  w=pathlib.Path(w);shutil.copytree(root/sdk,w/'source');shutil.copytree(root/sdk/'rhmiData',w/'rhmiData');(w/'rhmiData/resources').mkdir(exist_ok=True);(w/'data').mkdir()
  r=subprocess.run([node,str(HERE/'tile37.js'),str(w/'source'),m],cwd=w/'data',env={**os.environ,'EQ_HMI':hmi},capture_output=True,text=True,timeout=18)
  boot=(w/'data/getproger_eq_config.log').read_text() if (w/'data/getproger_eq_config.log').exists() else ''
  return {'sdk':sdk,'hmi':hmi,'mode':m,'pass':r.returncode==0 and 'SDK_BOOT local SDK exports available' in boot,'stdout':r.stdout,'stderr':r.stderr}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:rows=list(p.map(run,[(sdk,h,m) for sdk in stages for h in ['ID7','ID8'] for m in modes]))
a.out.write_text(json.dumps(rows,indent=2))
for sdk in stages:
 r=[x for x in rows if x['sdk']==sdk];print(sdk,sum(x['pass'] for x in r),'/',len(r))
print(json.dumps([x for x in rows if not x['pass']],ensure_ascii=False))
raise SystemExit(any(not x['pass'] for x in rows))
