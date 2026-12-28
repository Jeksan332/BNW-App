"""Positive original, known-bad, exact candidate, UI-only, lock drift, and fabricated physical status."""
import hashlib,io,sys,tarfile,tempfile,unittest
from pathlib import Path
import gate
class Gate(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
 def tearDown(self):self.tmp.cleanup()
 def change(self,key):
    dst=self.root/'different.tgz'
    with tarfile.open(archive) as src,tarfile.open(dst,'w:gz') as out:
      for m in src:
        b=src.extractfile(m).read()+(b'\n' if m.name=='package/'+key else b'');m.size=len(b);out.addfile(m,io.BytesIO(b))
    return dst
 def test_exact(self):self.assertIn('UNVERIFIED',gate.run(archive,lock,'model'))
 def test_unknown_physical(self):self.assertRaises(ValueError,gate.run,archive,lock,'hardware')
 def test_ui_independent(self):self.assertIn('unchanged',gate.run(self.change('javascript/view.js'),lock,'module'))
 def test_ui_cannot_be_published_as_exact_asset(self):self.assertRaises(ValueError,gate.run,self.change('javascript/view.js'),lock,'model')
 def test_startup_drift(self):self.assertRaises(ValueError,gate.run,self.change('javascript/kit/mgu.js'),lock,'module')
 def test_audio_boundary(self):self.assertRaises(ValueError,gate.run,self.change('permissions.json'),lock,'module')
if __name__=='__main__':
 archive,lock=sys.argv[1:];unittest.main(argv=[sys.argv[0]])
