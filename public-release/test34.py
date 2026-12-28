#!/usr/bin/env python3
"""Verify own-app lifecycle declarations survive both stock source linkers.
This verifies package content, not whether a real ECU authorizes the requests.
"""
import argparse,json,pathlib,subprocess,sys,tarfile,tempfile,hashlib
from build34 import lifecycle_acl
HERE=pathlib.Path(__file__).resolve().parent

def main(args):
 expected=lifecycle_acl(); rows=[]
 with tempfile.TemporaryDirectory() as w:
  root=pathlib.Path(w);src=root/'src';src.mkdir()
  with tarfile.open(args.package) as t:
   for m in t:
    n=pathlib.PurePosixPath(m.name);assert m.isfile() and not n.is_absolute() and '..' not in n.parts
    f=src.joinpath(*n.parts);f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(t.extractfile(m).read())
  actual=json.loads((src/'package/permissions.json').read_bytes());assert actual==expected
  assert len(actual['masterAccessTable'])==4 and len(actual['masterRegistrationTable'])==1
  assert all(x['uid']=='${APPNAME}' and x['defaultRequiredTrustLevel']=='HIGH' for x in actual['masterAccessTable']+actual['masterRegistrationTable'])
  assert all(not v for k,v in actual.items() if k not in ('masterAccessTable','masterRegistrationTable'))
  for i,upstream in enumerate(args.upstream):
   reference=json.loads((upstream/'apps/robertn_store/package/permissions.json').read_bytes());assert reference==expected
   bundle=root/f'linked{i}.tgz';subprocess.run(['node',str(HERE/'test-link33.js'),str(upstream.resolve()),str(src),str(bundle)],check=True)
   with tarfile.open(bundle) as t:
    names=[n for n in t.getnames() if n.endswith('permissions.json')];assert len(names)==1
    linked=json.load(t.extractfile(names[0]));assert linked==expected
    assert len([n for n in t.getnames() if n.endswith('javascript/runner.js')])==1
   rows.append({'upstream':str(upstream.name),'reference_acl_equal':True,'linked_acl_equal':True,'runner_present':True,'native_authorization_verified':False})
 print(json.dumps(rows,ensure_ascii=False));
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('package',type=pathlib.Path);p.add_argument('--upstream',type=pathlib.Path,action='append',required=True);main(p.parse_args())
