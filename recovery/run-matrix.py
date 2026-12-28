"""Model tests at the installed package.json.main, not a native BMW emulator."""
import argparse, concurrent.futures, json, os, shutil, subprocess, tarfile, tempfile
from pathlib import Path
base=Path(__file__).resolve().parent
MODES='tap empty-discovery frozen-log foreign duplicate map-denied active-denied init-denied reopen background cold-foreground cold-background-tap'.split()
def run(args, mode, binary):
    with tempfile.TemporaryDirectory() as w:
        w=Path(w);s=w/'source'
        if args.package.is_dir():
            shutil.copytree(args.package,s)
        else:
            with tarfile.open(args.package) as t:
                seen=set()
                for m in t:
                    n=Path(m.name)
                    if n.is_absolute() or '..' in n.parts or n.parts[0]!='package' or not m.isfile() or m.name in seen:raise ValueError('unexpected member')
                    seen.add(m.name); f=s/n.relative_to('package');f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(m).read())
        shutil.copytree(s/'rhmiData',w/'rhmiData');(w/'rhmiData/resources').mkdir(exist_ok=True);(w/'data').mkdir()
        r=subprocess.run([binary,str(base/'tile-test.js'),str(s),mode],cwd=str(w),capture_output=True,text=True,timeout=18)
        try: d=json.loads(r.stdout.splitlines()[-1])
        except (ValueError,IndexError): d={'mode':mode,'node':str(binary),'issue':'process exited before result'}
        d['pass']=r.returncode==0
        return d
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('package',type=Path);p.add_argument('--node',action='append',default=[]);p.add_argument('--out',type=Path,required=True);p.add_argument('--parallel',type=int,default=3);args=p.parse_args()
    args.package=args.package.resolve();comb=[(m,b) for b in (args.node or ['node']) for m in MODES]
    with concurrent.futures.ThreadPoolExecutor(args.parallel) as e:
        rows=list(e.map(lambda v:run(args,*v),comb))
    args.out.write_text(json.dumps(rows,indent=2)+'\n')
    print(sum(r['pass'] for r in rows),'/',len(rows),[(r['mode'],r['node']) for r in rows if not r['pass']]);raise SystemExit(any(not r['pass'] for r in rows))
