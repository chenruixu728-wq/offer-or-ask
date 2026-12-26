"""Local functional checks for the update delivery."""
import copy
from pathlib import Path
import sys
import unittest
from tempfile import TemporaryDirectory
import json
import csv
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'skill'))
from bulletin import items,combine,render,packed,fingerprint

def pair(focus,lines,tag,number,reverse=False):
    order=lines[::-1] if reverse else lines
    h=fingerprint(packed({'target':focus,'statements':list(enumerate(order,1))}))
    shown=(len(lines)+1-number) if reverse and number else number
    return dict(userSha256=h,answer=f'{tag} {shown}',effect=tag,line=number,stop='stop',inputTokens=20,outputTokens=5,ms=17)

class UpdateChecks(unittest.TestCase):
    def setUp(self):
        self.notes=[dict(id='A',at='2026-12-25T12:00:00Z',role='publisher',
           url='https://github.com/test/case/issues/9',lines=['Poster taken','Map open'],
           targets=[dict(id='X1',focus='Map')])]
        self.trace=dict(kind='update-pairs-v1',loopback=True,predictions=[],weights={'sha256':'fixture'},
            harness='fixture',prompt='fixture',options={},startupMs=0,elapsedMs=300,method='fixture',
            host='fixture',platform='fixture',device='fixture',started='fixture',backend='fixture',
            settings={},sourceSha256='fixture')
        self.rebuild()

    def rebuild(self,tag='open',line=2):
        b=self.notes[0]
        self.trace['predictions']=[dict(id=t['id'],
            forward=pair(t['focus'],b['lines'],tag,line),
            reverse=pair(t['focus'],b['lines'],tag,line,True)) for t in b['targets']]

    def record(self):return combine(self.notes,self.trace)[0]

    def test_reverse_index(self):
        r=self.record()
        self.assertEqual((r['forward'],r['reverse'],r['line'],r['source_sentence']),('open 2','open 1',2,'Map open'))
        self.assertEqual(r['next_check'],'recheck')

    def test_absence_has_no_citation(self):
        self.rebuild('absent',0)
        self.assertEqual(self.record()['source_sentence'],'')
        self.assertEqual(self.record()['next_check'],'unmentioned')

    def test_no_evidence_promotion(self):
        for tag,n in [('wait',2),('taken',1),('open',2),('absent',0)]:
            self.rebuild(tag,n)
            self.notes[0]['role']='other'
            self.assertEqual(self.record()['next_check'],'writer')
            self.notes[0].update(role='publisher',url='')
            self.assertEqual(self.record()['next_check'],'practice')
            self.notes[0]['url']='https://github.com/test/case/issues/1'

    def test_reject_number_unmapped(self):
        self.trace['predictions'][0]['reverse']['answer']='open 2'
        self.assertRaises(ValueError,self.record)
        self.trace['predictions'][0]['reverse']['answer']='open 3'
        self.assertRaises(ValueError,self.record)

    def test_changing_order_or_focus_requires_a_new_read(self):
        self.notes[0]['lines'].reverse()
        self.assertRaises(ValueError,self.record)
        self.notes[0]['lines'].reverse()
        self.notes[0]['targets'][0]['focus']='Poster'
        self.assertRaises(ValueError,self.record)

    def test_changed_meaning_or_reference(self):
        for tag,n in [('taken',2),('open',1)]:
            self.trace['predictions'][0]['reverse']=pair('Map',self.notes[0]['lines'],tag,n,True)
            r=self.record()
            self.assertEqual((r['next_check'],r['line'],r['effect'],r['source_sentence']),('disagree',None,None,''))

    def test_length_stop_must_abstain(self):
        f=self.trace['predictions'][0]['forward']
        f.update(stop='length')
        self.assertRaises(ValueError,self.record)
        f.update(answer=None,effect=None,line=None)
        self.assertEqual(self.record()['next_check'],'invalid')
        self.assertEqual(self.record()['source_sentence'],'')

    def test_unsupported_strings(self):
        for field,bad in [('url','https://example.com'),('url','https://github.com/../x/issues/3'),
                          ('role','unknown'),('at','2026-02-31T14:00:00Z'),('id','\n')]:
            b=copy.deepcopy(self.notes)
            b[0][field]=bad
            self.assertRaises(ValueError,lambda:list(items(b)))

    def test_duplicate_and_missing(self):
        self.notes[0]['targets']*=2
        self.assertRaises(ValueError,lambda:list(items(self.notes)))
        self.notes[0]['targets'][1]={'id':'X2','focus':'Poster'}
        self.assertRaises(ValueError,self.record)
        self.rebuild()
        self.trace['predictions'].reverse()
        self.assertRaises(ValueError,self.record)

    def test_no_stale_review_key(self):
        key=self.record()['review_key']
        self.trace['predictions'][0]['forward']['ms']+=30
        self.assertEqual(self.record()['review_key'],key)
        self.notes[0]['targets'].append(dict(id='new',focus='Table'))
        self.rebuild()
        self.assertEqual(self.record()['review_key'],key)
        for field,value in [('role','other'),('url',''),('at','2026-12-25T13:00:00Z'),('id','B')]:
            old=self.notes[0][field]
            self.notes[0][field]=value
            self.assertNotEqual(self.record()['review_key'],key)
            self.notes[0][field]=old
        self.notes[0]['lines'][0]='Another item changed'
        self.rebuild()
        self.assertNotEqual(self.record()['review_key'],key)

    def test_open_is_never_a_pay_decision(self):
        for tag,n in [('wait',2),('open',2),('absent',0),('taken',1)]:
            self.rebuild(tag,n)
            self.assertIn(self.record()['next_check'],{'pending','recheck','unmentioned','recipient'})

    def test_plain_text_only(self):
        self.notes[0]['lines'][1]='=1+2,"</script><p>笔记</p>"'
        self.rebuild()
        with TemporaryDirectory() as t:
            paths=[Path(t)/n for n in ['out.html','out.csv','out.json']]
            render(self.notes,self.trace,'<script>__UPDATES_JSON__</script>',*paths)
            self.assertEqual(paths[0].read_text(encoding='utf8').count('</script>'),1)
            with paths[1].open(encoding='utf-8-sig',newline='') as f:
                saved=list(csv.DictReader(f))[0]
            self.assertEqual(saved['source_sentence'],"'"+self.notes[0]['lines'][1])
            self.assertEqual(json.loads(paths[2].read_text(encoding='utf8'))['rows'][0]['source_sentence'],self.notes[0]['lines'][1])
            self.assertRaises(FileExistsError,render,self.notes,self.trace,'__UPDATES_JSON__',*paths)

if __name__=='__main__':unittest.main()
