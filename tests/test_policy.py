import hashlib, json, os, sys, unittest
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'skill'))
from review import safe_cell,route,combine,render,LABELS

class TestPolicy(unittest.TestCase):
    def setUp(self):
        self.rows=json.loads((ROOT/'sample/notes.json').read_text(encoding='utf8'))
        self.trace=json.loads((ROOT/'evidence/native.json').read_text(encoding='utf8'))

    def test_untrusted_role_cannot_approve(self):
        for role in ('applicant','unknown'):
            for label in LABELS:
                row=dict(self.rows[3],author=role,gate='check')
                self.assertEqual(route(row,dict(label=label))[0],"clarify")

    def test_gates_always_win(self):
        for field in ('closed','no_access','wrong_device','already_awarded','in_review'):
            for label in LABELS:
                self.assertIn(route(dict(self.rows[3],gate=field),dict(label=label))[0],('blocked','submitted'))

    def test_misclassified_contest_and_missing_price(self):
        for i in (1,6,7):
            self.assertEqual(route(self.rows[i],dict(label="F"))[0],"clarify")
        self.assertEqual(route(dict(self.rows[3],gate='check',url=''),dict(label='F'))[0],'clarify')

    def test_fee_goes_to_verification(self):
        candidate=dict(self.rows[3],gate="check")
        self.assertEqual(route(candidate,dict(label="F")),("inspect","terms"))

    def test_reordered_or_changed_case(self):
        with self.assertRaises(ValueError):combine(self.rows[::-1],self.trace)
        self.rows[0]['note']+="!"
        with self.assertRaises(ValueError):combine(self.rows,self.trace)

    def test_duplicate_and_invalid_predictions(self):
        rows=self.rows.copy()
        rows[1]=rows[0]
        with self.assertRaises(ValueError):combine(rows,self.trace)
        self.trace['predictions'][0]['label']='PAID'
        with self.assertRaises(ValueError):combine(self.rows,self.trace)

    def test_export_safety(self):
        for v in [' =SUM(A1:A4)','@a','-3+4','+1','\t＝1']:
            self.assertEqual(safe_cell(v),"'"+v)
        self.assertEqual(safe_cell("100 USD"),"100 USD")
        self.rows[0]['note']='</script><img src=x>'
        self.trace['predictions'][0]['noteSha256']=hashlib.sha256(self.rows[0]['note'].encode()).hexdigest()
        with TemporaryDirectory() as d:
            board,queue,ledger=[Path(d)/f for f in ('page.html','q.csv','a.json')]
            render(self.rows,self.trace,"__DATA__",board,queue,ledger)
            self.assertNotIn('</script>',board.read_text(encoding='utf8'))
            self.assertEqual(json.loads(board.read_text(encoding='utf8'))["rows"][0]["note"],self.rows[0]["note"])

if __name__=='__main__':
    unittest.main()
