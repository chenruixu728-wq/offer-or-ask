"""First-desk tests on future inputs. No model, browser or network."""
import csv
import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import unittest

from verify import ROOT, digest, load, verify_delivery
from review import AMOUNT, route


class PriceTest(unittest.TestCase):
    def outcome(self,note,author="organizer",gate="check"):
        message=dict(note=note,author=author,gate=gate,url="https://github.com/example/project/issues/1")
        return route(message,dict(label="F"))

    def test_literal_number_with_context(self):
        for price in ("200 NIS","200ILS","NIS 200","ils200","1,300.50 ILS","\u20aa80","80 \u20aa",
                      "USD 120","150 GBP","$150","$1,000.00","120 RMB","50 EUR"):
            line=f"After acceptance we pay {price}, within one week."
            with self.subTest(price=price):
                self.assertEqual([m.group() for m in AMOUNT.finditer(line)],[price])
                self.assertEqual(self.outcome(line),("inspect","terms"))

    def test_unrecognized_unsupported_or_partial(self):
        for text in ("NIST 600", "FINIS 340", "200 NISSAN", "200 NIS_backup",
                     "250 USDOT", "USD 12,34", "2,00 ILS", "20.2.3 NIS", "$1,00.20"):
            with self.subTest(text=text):
                self.assertEqual(AMOUNT.search(text),None)
                self.assertEqual(self.outcome(text),("clarify","no_price"))

    def test_access_and_author_override_a_fee(self):
        note="We can pay 200 NIS on acceptance."
        for who in ("unknown","applicant"):
            self.assertEqual(self.outcome(note,author=who)[0],"clarify")
        for gate in ("closed","no_access","already_awarded","wrong_device"):
            self.assertEqual(self.outcome(note,gate=gate)[0],"blocked")
        self.assertEqual(self.outcome(note,gate="in_review")[0],"submitted")

    def test_suspicious_prices_stay_visible(self):
        for note in ("$0", "0.00 NIS", "ILS 000.00","-$12", "\u2212 5 ILS", "Raised from $10 to $50.",
                     "200 NIS or $50", "NIS 300.00 and NIS 300.00", "Can we get $200?"):
            with self.subTest(note=note):
                self.assertIsNotNone(AMOUNT.search(note))
                self.assertEqual(self.outcome(note),("clarify","conflict"))

    def test_total_alone_would_hide_a_change(self):
        offers=[("old","Raised from $10 to $50."),("new","We pay 200 NIS on acceptance.")]
        result=[key for key,note in offers if self.outcome(note)[0]=="inspect"]
        self.assertEqual(len(result),len(["old"]))
        self.assertEqual(result,["new"])


class FolderTest(unittest.TestCase):
    def setUp(self):
        self.tmp=TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        for file in ("receipt.json","rejections.json","audit.json","review.html","queue.csv"):
            copyfile(ROOT/"demo"/file,self.root/file)
        for source,name in (("ui/page.html","page.html"),("sample/notes.json","notes.json"),
                            ("evidence/native.json","trace.json")):
            copyfile(ROOT/source,self.root/name)

    def save(self,name,obj):
        (self.root/name).write_text(json.dumps(obj,ensure_ascii=False),encoding="utf8")

    def stamp(self,name):
        # Simulate a writer that records an incorrect but self-consistent file.
        obj=load(self.root/"receipt.json")
        item=next(e for e in obj["receipt"]["outputs"] if e["path"]==name)
        item["sha256"]=digest(self.root/name)
        self.save("receipt.json",obj)

    def test_actual_run_members(self):
        summary=verify_delivery(self.root)
        self.assertEqual(summary["count"],32)
        self.assertEqual(summary["inspect"],["R12"])
        self.assertEqual(len(summary["checked"]),8)

    def test_changed_copy_is_not_replaced_by_example(self):
        records=load(self.root/"notes.json")
        records[0]["author"]="unknown"
        self.save("notes.json",records)
        with self.assertRaisesRegex(AssertionError,"Changed file: notes.json"):
            verify_delivery(self.root)

    def test_reordered_csv_even_when_size_and_count_match(self):
        file=self.root/"queue.csv"
        with file.open(encoding="utf-8-sig",newline="") as f:
            rows=list(csv.reader(f))
        rows[1],rows[2]=rows[2],rows[1]
        with file.open("w",encoding="utf-8-sig",newline="") as f:
            csv.writer(f).writerows(rows)
        self.stamp(file.name)
        with self.assertRaisesRegex(AssertionError,"CSV differs"):
            verify_delivery(self.root)

    def test_wrong_ledger_same_counts(self):
        ledger=load(self.root/"audit.json")
        a=next(r for r in ledger["rows"] if r["route"]=="inspect")
        b=next(r for r in ledger["rows"] if r["route"]=="clarify")
        a["route"],b["route"]=b["route"],a["route"]
        self.save("audit.json",ledger)
        self.stamp("audit.json")
        with self.assertRaisesRegex(AssertionError,"Policy replay differs"):
            verify_delivery(self.root)

    def test_incomplete_receipt(self):
        obj=load(self.root/"receipt.json")
        obj["receipt"]["inputs"].pop()
        self.save("receipt.json",obj)
        with self.assertRaisesRegex(AssertionError,"Wrong members"):
            verify_delivery(self.root)


if __name__=="__main__":
    unittest.main()
