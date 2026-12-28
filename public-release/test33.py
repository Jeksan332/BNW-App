#!/usr/bin/env python3
"""Compile with an upstream MGU Store linker and exercise a synthetic SDK, never a physical MGU."""
import argparse,concurrent.futures,os,subprocess,tempfile,shutil,json,pathlib,tarfile
HERE=pathlib.Path(__file__).resolve().parent
modes='tap empty-discovery frozen-log foreign duplicate map-denied active-denied init-denied reopen background cold-foreground cold-background-tap cold-late-active cold-late-hide cold-late-denied cold-initial-hidden cold-initial-unknown cold-double-hidden cold-sourced-hide cold-initial-then-hide cold-visible-then-hide sdk-event-pending sdk-double-event sdk-config-no-rhmi own-entry own-entry-denied own-entry-foreign open-invalid-once open-invalid-hide open-permission-denied'.split()
def main(args):
 with tempfile.TemporaryDirectory() as work:
  root=pathlib.Path(work);source=root/'source';source.mkdir()
  with tarfile.open(args.package) as t:
   for member in t:
    name=pathlib.PurePosixPath(member.name);assert member.isfile() and not name.is_absolute() and '..' not in name.parts
    f=source.joinpath(*name.parts);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(member).read())
  for i,upstream in enumerate(args.upstream):
   archive=root/f'{i}.tgz';subprocess.run(['node',str(HERE/'test-link33.js'),str(upstream.resolve()),str(source),str(archive)],check=True)
   dst=root/str(i);dst.mkdir()
   with tarfile.open(archive) as t:
    for member in t:
     n=pathlib.PurePosixPath(member.name);assert member.isfile() and not n.is_absolute() and '..' not in n.parts
     f=dst.joinpath(*n.parts);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(member).read())
  def run(job):
   sdk,hmi,m=job
   with tempfile.TemporaryDirectory() as w:
    w=pathlib.Path(w);shutil.copytree(root/str(sdk),w/'source');shutil.copytree(root/str(sdk)/'rhmiData',w/'rhmiData');(w/'rhmiData/resources').mkdir(exist_ok=True);(w/'data').mkdir()
    r=subprocess.run(['node',str(HERE/'tile33.js'),str(w/'source'),m],cwd=w,env={**os.environ,'EQ_HMI':hmi},capture_output=True,text=True,timeout=18)
    boot=(w/'data/getproger_eq_config.log').read_text() if (w/'data/getproger_eq_config.log').exists() else ''
    return {'sdk':sdk,'hmi':hmi,'mode':m,'pass':r.returncode==0 and 'SDK_BOOT local SDK exports available' in boot,'stdout':r.stdout,'stderr':r.stderr}
  with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:rows=list(p.map(run,[(sdk,h,m) for sdk in range(len(args.upstream)) for h in ['ID7','ID8'] for m in modes]))
  print(sum(x['pass'] for x in rows),'/',len(rows));print(json.dumps([x for x in rows if not x['pass']],ensure_ascii=False));args.out.write_text(json.dumps(rows,ensure_ascii=False,indent=2));raise SystemExit(any(not x['pass'] for x in rows))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('package',type=pathlib.Path);p.add_argument('--upstream',type=pathlib.Path,action='append',required=True);p.add_argument('--out',type=pathlib.Path,required=True);main(p.parse_args())
