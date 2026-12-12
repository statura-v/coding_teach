"""Exercise the local update code without sending network requests."""
import sys
import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory
import json

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server

class TestUpdates(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        server.HISTORY=Path(tmp.name)/'history.json'
        self.snap=json.loads(next((ROOT/'research/job-market/snapshots').glob('*-ru.json')).read_text('utf-8'))

    def test_append_and_failure(self):
        pages=[dict(term=t,page=1,items=[]) for t in self.snap['queries']]
        with patch.object(server,'collect',return_value=pages), patch.object(server,'summarize',return_value=self.snap):
            for i in range(2):
                server.STATUS['ru']={'running':True}
                server.refresh('ru')
                self.assertIn('completed',server.STATUS['ru'])
                self.assertEqual(len(server.history()),i+1)
            self.snap['rows'][0]['paid']=-1
            server.refresh('ru')
            self.assertIn('error',server.STATUS['ru'])
            self.assertEqual(len(server.history()),2)

    def test_duplicate_click(self):
        server.STATUS={'ru':{},'world':{}}
        with patch.object(server.threading,'Thread') as worker:
            server.begin()
            server.begin()
            self.assertEqual(worker.call_count,2)

if __name__=='__main__':
    unittest.main()
