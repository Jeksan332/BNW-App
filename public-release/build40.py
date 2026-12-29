import json,gzip,tarfile,io,hashlib,pathlib,sys
D=pathlib.Path(__file__).parent;base=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);sha=lambda b:hashlib.sha256(b).hexdigest();assert sha(base.read_bytes())=='3aaea447b5b4c1578def32631d0d54fc60280f1e6f91b57f9fa3c4ce38630690'
with tarfile.open(base) as t:old={x.name:t.extractfile(x).read() for x in t if x.isfile()}
a=dict(old)
for n in ['mgu-app.json','package/package.json','package/npm-shrinkwrap.json','package/rhmiData/application.json','package/javascript/kit/app-spec.json','package/javascript/view.js','package/javascript/diagnostics.js']:
 assert b'0.0.39' in a[n];a[n]=a[n].replace(b'0.0.39',b'0.0.40')
n='package/javascript/diagnostics.js';b=a[n];b=b.replace(b"const detail=require('./diagnostic-detail');",b"const detail=require('./diagnostic-detail');\nconst tail=require('./diagnostic-tail');")
oldfrag=b"            if(!disabled){queue.push(line);pump();}\n";assert b.count(oldfrag)==1
b=b.replace(oldfrag,b"""            if(!disabled){queue.push(line);pump();}
            if(phase==='SDK_START_REJECTED'&&error){
                const d=tail.split(error);
                const parts=['SDK_ERR_CHAIN codes='+(d.markers.join('+')||'OTHER')+' paths='+(d.pathTags.join('+')||'OTHER')+' tokens='+d.total].concat(d.chunks.map((s,i)=>'SDK_ERR_PART '+(i+1)+'/'+d.chunks.length+' words='+s));
                for(const part of parts){if(count>=48)break;const l='EQCF 0.0.40 pid='+identity+' seq='+(++count)+' '+part;try{output(l);}catch(_){};if(!disabled){queue.push(l);pump();}}
            }
""");a[n]=b;a['package/javascript/diagnostic-tail.js']=(D/'tail40.js').read_bytes()
assert a['package/javascript/kit/mgu.js']==old['package/javascript/kit/mgu.js'];assert a['package/javascript/runner.js']==old['package/javascript/runner.js'];assert a['src/entry.js']==old['src/entry.js'];assert a['package/permissions.json']==old['package/permissions.json'];assert a['package/manifest.json']==old['package/manifest.json'];assert a['package/javascript/audio.js']==old['package/javascript/audio.js'];assert len([n for n in old if a[n]!=old[n]])==7
out.mkdir(parents=True,exist_ok=True);p=out/'getproger_eq_config@0.0.40.tgz'
with p.open('wb') as f,gzip.GzipFile(filename='',mode='wb',fileobj=f,mtime=0) as g,tarfile.open(fileobj=g,mode='w',format=tarfile.USTAR_FORMAT) as t:
 for n,b in sorted(a.items()):
  q=pathlib.PurePosixPath(n);assert not q.is_absolute() and '..' not in q.parts and 'node_modules' not in q.parts;m=tarfile.TarInfo(n);m.size=len(b);m.mode=0o644;m.mtime=0;t.addfile(m,io.BytesIO(b))
cat=json.loads((base.parent/'catalog.json').read_bytes());c=cat['components'][0];c['version']=c['highest']='0.0.40';c['artifact']={'name':p.name,'size':p.stat().st_size,'sha256':sha(p.read_bytes()),'url':'https://github.com/Jeksan332/BNW-App/releases/download/catalog/'+p.name};c['description']='ID7 / ID8. Diagnostic-only: nested SDK error chain and known resource categories in Save logs. Native launch unverified.';c['texts']['ru']['description']='ID7 / ID8. Диагностика вложенной ошибки SDK и категорий ресурсов в Save logs. Запуск на автомобиле не подтверждён.'
(out/'catalog.json').write_text(json.dumps(cat,indent=2,ensure_ascii=False)+'\n');store=json.loads((base.parent/'mgu-store.json').read_bytes());store['apps'][c['id']]['description']=c['description'];store['apps'][c['id']]['texts']['ru']['description']=c['texts']['ru']['description'];(out/'mgu-store.json').write_text(json.dumps(store,indent=2,ensure_ascii=False)+'\n');(out/'getproger_eq_config.png').write_bytes((base.parent/'getproger_eq_config.png').read_bytes());print(sha(p.read_bytes()),p.stat().st_size,'files unchanged',sum(old.get(k)==v for k,v in a.items()))
