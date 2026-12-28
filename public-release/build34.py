#!/usr/bin/env python3
"""0.34 isolates the standard application's own lifecycle ACL declarations.
Observed in public Vitals (MIT), MGU Store and Maps on cluster. No new vehicle
proxies, access to other apps, or SDK redistribution. The stock installer
still assigns the application's actual identity and enforces the grants.
"""
import argparse,gzip,hashlib,io,json,pathlib,subprocess,sys,tarfile,tempfile,shutil
ROOT=pathlib.Path(__file__).resolve().parents[1];ID='getproger_eq_config';VERSION='0.0.34';BASE='178c6b8282d5a90a9be56821c925916439abed104dbe46217c9771fa69146ec3'
def sha(b):return hashlib.sha256(b).hexdigest()
def enc(o):return (json.dumps(o,indent=2,ensure_ascii=False)+'\n').encode()
def lifecycle_acl():
 # Standard, publicly documented OAP lifecycle template; ${APPNAME} is resolved by BMW's installer.
 # Only the application's own UID: never another app, car controls, a new SOME/IP service, or root.
 def common(typ, domain, iface):
  return {'_typeName':'joynr.infrastructure.DacTypes.'+typ,'uid':'${APPNAME}','domain':domain,'interfaceName':iface,'defaultRequiredTrustLevel':'HIGH','possibleRequiredTrustLevels':[],'defaultRequiredControlEntryChangeTrustLevel':'HIGH','possibleRequiredControlEntryChangeTrustLevels':[]}
 entries=[('de.bmw.infotainment.telematic.oap.oapcontroller','de/bmw/infotainment/telematic/oapcontroller/OAPController'),('de.bmw.infotainment.telematic.oap.appStatus_${APPNAME}','de/bmw/infotainment/telematic/oap/appstatus/AppStatus'),('de.bmw.infotainment.telematic.oap.appstart','de/bmw/infotainment/telematic/oap/appstart/AppStart'),('de.bmw.infotainment.telematic.oap.privateEntryPoint_${APPNAME}','de/bmw/infotainment/telematic/oap/privateentrypoint/PrivateEntryPoint')]
 access=[{**common('MasterAccessControlEntry',domain,iface),'operation':'*','defaultConsumerPermission':'YES','possibleConsumerPermissions':[]} for domain,iface in entries]
 provider={**common('MasterRegistrationControlEntry','de.bmw.infotainment.telematic.oap.heartbeat_${APPNAME}','de/bmw/infotainment/telematic/oap/heartbeat/HeartbeatMonitor'),'defaultProviderPermission':'YES','possibleProviderPermissions':[]}
 return {'masterAccessTable':access,'mediatorAccessTable':[],'ownerAccessTable':[],'masterRegistrationTable':[provider],'mediatorRegistrationTable':[],'ownerRegistrationTable':[],'domainRoleTable':[]}
def main(out):
 out.mkdir(exist_ok=True,parents=True)
 with tempfile.TemporaryDirectory() as td:
  ref=pathlib.Path(td)/'prev';subprocess.run([sys.executable,'-B',str(ROOT/'public-release/build33.py'),str(ref)],check=True)
  prev=ref/(ID+'@0.0.33.tgz');assert sha(prev.read_bytes())==BASE
  with tarfile.open(prev) as t:
   data={}
   for m in t:
    n=pathlib.PurePosixPath(m.name);assert m.isfile() and not n.is_absolute() and '..' not in n.parts and m.name not in data
    data[m.name]=t.extractfile(m).read()
  before=data.copy();n='package/permissions.json';assert json.loads(data[n])=={'masterAccessTable':[],'masterRegistrationTable':[]};data[n]=enc(lifecycle_acl())
  version_files=['mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js']
  for n in version_files:
   assert data[n].count(b'0.0.33')==1,n;data[n]=data[n].replace(b'0.0.33',VERSION.encode())
  assert set(data)==set(before) and {n for n in data if data[n]!=before[n]}==set(version_files+['package/permissions.json'])
  assert not any('node_modules' in n or 'oapgen' in n for n in data)
  dst=out/(ID+'@'+VERSION+'.tgz')
  with dst.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
   for n,b in sorted(data.items()):
    m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
  shutil.copyfile(ref/(ID+'.png'),out/(ID+'.png'))
  catalog=json.loads((ref/'catalog.json').read_bytes());c=catalog['components'][0];assert c['id']==ID and len(catalog['components'])==1
  c['version']=c['highest']=VERSION;c['artifact']={'name':dst.name,'size':dst.stat().st_size,'sha256':sha(dst.read_bytes()),'url':f'https://github.com/Jeksan332/BNW-App/releases/download/catalog/{dst.name}'}
  c['description']='ID7 / ID8. Standard own-app lifecycle declarations; native verification pending.';c['texts']['ru']['description']='ID7 / ID8. Штатные права жизненного цикла собственного приложения; проверка на реальном MGU ожидается.'
  (out/'catalog.json').write_bytes(enc(catalog));md=json.loads((ref/'mgu-store.json').read_bytes());md['apps'][ID]['description']=c['description'];md['apps'][ID]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_bytes(enc(md))
  print('0.34',dst,sha(dst.read_bytes()))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('out',type=pathlib.Path);main(p.parse_args().out)
