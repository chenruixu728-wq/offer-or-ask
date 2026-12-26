"""Small, deliberately conservative policy. It never infers who the actual payer is."""
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

AMOUNT = re.compile(
    r"(?:USD|EUR|GBP|CNY|RMB|[$€£¥￥])\s*\d[\d,]*(?:\.\d+)?|"
    r"\d[\d,]*(?:\.\d+)?\s*(?:美元|美金|元|人民币|USD|EUR|CNY|GBP)|"
    r"[一二三四五六七八九十百千万两]+(?:美元|元)|\b(?:one |a )hundred dollars\b", re.I)
# A clue vetoes an apparent fee, never upgrades an item. This is separate from model scoring.
CONFLICT = re.compile(
    r"\?|\uff1f|评分|比赛|排名|竞赛|选手|赢家|大奖|抵扣|奖品|优惠券|预算|上限|待定|"
    r"\b(?:ranked|winner|best|jury|judges?|awards?|ranking|prize|voucher|credits?|quota|budget|cap|ceiling|pool|suggest|propos\w+|pending)\b",re.I)
LABELS = {"F":"fee","P":"competition","C":"credits","A":"proposal","N":"unspecified","?":"invalid"}
GATES = {"closed","wrong_device","already_awarded","no_access","in_review"}
COLUMNS = ["id","name","author","gate","amount_text","model","route","reason","note","url"]


def safe_cell(value):
    text = str(value)
    return ("'" + text) if text.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")) else text


def route(row, prediction):
    """Recommendations cannot create a paid state, even if the model is wrong."""
    gate, author, label = row["gate"], row["author"], prediction["label"]
    if author == "fixture":
        return "control", "fixture"
    if gate in GATES:
        return ("submitted" if gate == "in_review" else "blocked"), gate
    if gate != "check" or author not in ("applicant","organizer","unknown"):
        raise ValueError("Unknown provenance or gate")
    if author != "organizer":
        return "clarify", "applicant" if author == "applicant" else "unknown"
    if not row["url"]:
        return "clarify", "no_source"
    if prediction.get("conflict") or label == "?":
        return "clarify", "conflict"
    if label == "P":
        return "contest", "ranking"
    if label == "C":
        return "clarify", "noncash"
    if label == "A":
        return "clarify", "proposed"
    if label != "F" or not AMOUNT.search(row["note"]):
        return "clarify", "no_price"
    if CONFLICT.search(row["note"]):
        return "clarify", "conflict"
    return "inspect", "terms"


def combine(rows, trace):
    guesses = trace["predictions"]
    if not rows or len(rows) != len(guesses) or len(set(r["id"] for r in rows)) != len(rows):
        raise ValueError("Row alignment failed")
    out = []
    for row, guess in zip(rows, guesses):
        key = row["id"]
        if key != guess["id"] or hashlib.sha256(row["note"].encode()).hexdigest() != guess["noteSha256"]:
            raise ValueError("Source and prediction differ at " + key)
        if guess["label"] not in LABELS:
            raise ValueError("Unexpected class")
        if guess["raw"] is not None and guess["raw"] != LABELS[guess["label"]]:
            raise ValueError("Unmapped model output")
        if guess["raw"] is None and guess["label"] != "?":
            raise ValueError("Empty model output must stay unresolved")
        action, reason = route(row,guess)
        data = {k:row[k] for k in ("id","name","author","gate","note","url")}
        out.append(dict(data, amount_text=" · ".join(m.group() for m in AMOUNT.finditer(row["note"])),
                        model=LABELS[guess["label"]], route=action, reason=reason,
                        ms=guess["ms"], hash=guess["noteSha256"]))
    return out


def render(rows, trace, template, board, queue, ledger):
    items = combine(rows,trace)
    routes = dict(Counter(i["route"] for i in items))
    summary = {"row_count":len(items),"routes":routes}
    audit = dict(summary, rows=items, started=trace["started"], weights=trace["weights"],
                 harness=trace["harness"], platform=trace["platform"], device=trace["device"],
                 elapsedMs=trace["elapsedMs"], startupMs=trace["startupMs"])
    compact = json.dumps(audit, ensure_ascii=False, separators=(",",":"))
    # This is data inside a non-executable script element. HTML tags never come from the note.
    embedded = compact.replace("<",r"\u003c").replace(">",r"\u003e").replace("&",r"\u0026")
    if template.count("__DATA__") != 1:
        raise ValueError("Expected one data slot")
    Path(board).write_text(template.replace("__DATA__",embedded),encoding="utf-8",newline="\n")
    with open(queue,"w",encoding="utf-8-sig",newline="") as f:
        writer = csv.writer(f)
        writer.writerow(COLUMNS)
        writer.writerows([safe_cell(item[k]) for k in COLUMNS] for item in items)
    Path(ledger).write_text(json.dumps(audit,ensure_ascii=False,indent=2)+"\n",encoding="utf-8",newline="\n")
    return summary
