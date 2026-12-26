"""StructuredSkillExecutor entry point. No imports from the project or the network."""
import csv
from collections import Counter
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import re

COLUMNS = (
    "id", "focus", "as_of_utc", "source_role", "practice", "next_check",
    "effect", "line", "source_sentence", "forward", "reverse", "source", "review_key",
)
ID = re.compile(r"[A-Za-z0-9_-]{1,32}")
SOURCE = re.compile(
    r"https://github\.com/(?!\.{1,2}/)[a-zA-Z0-9_.-]+/(?!\.{1,2}/)[a-zA-Z0-9_.-]+/"
    r"(?:issues|pull)/[1-9][0-9]*(?:#(?:issuecomment|discussion_r)-?[0-9]+)?"
)
ANSWER = re.compile(r"(open|wait|taken|absent)\s+([0-6])",re.I|re.ASCII)
FORBID = re.compile(r"[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]")
CHECKS = dict(open="recheck",taken="recipient",wait="pending",absent="unmentioned")


def need(condition,message):
    if not condition:
        raise ValueError(message)


def packed(x):
    return json.dumps(x, ensure_ascii=False, separators=(",",":"), allow_nan=False)


def fingerprint(s):
    return sha256(s.encode("utf8")).hexdigest()


def safe(value):
    s=str(value)
    return ("'"+s) if s.lstrip().startswith(("=","+","-","@","＋","＝","－","＠")) else s


def short(s,n):
    return (isinstance(s,str) and s and s==s.strip() and not FORBID.search(s)
            and len(s.encode("utf8"))<=n)


def items(notes):
    need(isinstance(notes,list) and 1<=len(notes)<=60,"Bad number of bulletins")
    seen=set()
    groups=set()
    for b in notes:
        need(isinstance(b,dict) and set(b)=={"id","url","role","lines","targets","at"},"Bad bulletin fields")
        need(isinstance(b["id"],str) and ID.fullmatch(b["id"]) and b["id"] not in groups,"Bad bulletin ID")
        groups.add(b["id"])
        when=b["at"]
        need(isinstance(when,str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z",when),"Bad timestamp")
        datetime.strptime(when,"%Y-%m-%dT%H:%M:%SZ")
        link=b["url"]
        need(isinstance(link,str) and len(link)<=350 and (not link or SOURCE.fullmatch(link)),"Bad source URL")
        need(b["role"] in ("publisher","other"),"Unrecognized role")
        ls=b["lines"]
        need(isinstance(ls,list) and 2<=len(ls)<=6 and all(short(s,400) for s in ls)
             and len(ls)==len(set(ls)) and len("".join(ls).encode("utf8"))<=1600,"Invalid statements")
        need(isinstance(b["targets"],list) and b["targets"],"No work items")
        for t in b["targets"]:
            need(isinstance(t,dict) and set(t)=={"id","focus"} and short(t["focus"],180),"Bad target")
            need(isinstance(t["id"],str) and ID.fullmatch(t["id"]) and t["id"] not in seen,"Bad target ID")
            seen.add(t["id"])
            need(len(seen)<=120,"Too many items")
            yield b,t


def decode(focus,lines,output,rev):
    displayed=lines[::-1] if rev else lines
    q=packed({"target":focus,"statements":list(enumerate(displayed,1))})
    need(output["userSha256"]==fingerprint(q),"Prompt no longer matches item")
    need(all(type(output[k]) is int and output[k]>=0 for k in ("ms","inputTokens","outputTokens")),
         "Invalid metrics")
    need(output["stop"] in ("stop","length","content_filter","tool_calls","error"),"Unknown stop code")
    if output["answer"] is None:
        need(output["line"] is None and output["effect"] is None,"Incomplete abstention")
        return None
    need(output["stop"]=="stop","A truncated reply cannot have a label")
    m=ANSWER.fullmatch(output["answer"])
    need(m,"Unexpected model response")
    tag,idx=m.group(1).lower(),int(m.group(2))
    need(idx<=len(lines) and (idx==0)==(tag=="absent"),"Unsupported citation")
    origin=len(lines)+1-idx if rev and idx else idx
    need(output["effect"]==tag and type(output["line"]) is int and output["line"]==origin,"Misattributed statement")
    return tag,origin


def decide(b,a,z):
    if a is None or z is None:
        return "invalid"
    if a!=z:
        return "disagree"
    if b["role"]!="publisher":
        return "writer"
    if not b["url"]:
        return "practice"
    return CHECKS[a[0]]


def combine(notes,trace):
    need(trace["kind"]=="update-pairs-v1" and trace["loopback"] is True,"Expected a paired local trace")
    pred=trace["predictions"]
    rows=[]
    for i,(b,t) in enumerate(items(notes)):
        need(i<len(pred) and pred[i]["id"]==t["id"],"Item order changed")
        p=pred[i]
        a=decode(t["focus"],b["lines"],p["forward"],False)
        z=decode(t["focus"],b["lines"],p["reverse"],True)
        effect,num=a if a and a==z else (None,None)
        reason=decide(b,a,z)
        # Reuse a human choice only for the same item, context, normalized reads and inference recipe.
        # A different latency, a new capture time of the model or a change to a sibling target is immaterial.
        stamp=[1,t["id"],t["focus"],b["id"],b["role"],b["at"],b["url"],b["lines"],a,z,
               trace["weights"]["sha256"],trace["harness"],trace["prompt"],trace["options"]]
        key=fingerprint(json.dumps(stamp,sort_keys=True,ensure_ascii=False,separators=(",",":")))
        rows.append(dict(
            id=t["id"],group=b["id"],focus=t["focus"],as_of_utc=b["at"],
            source_role=b["role"],practice=not bool(b["url"]),next_check=reason,
            effect=effect,line=num,source_sentence=b["lines"][num-1] if num else "",
            forward=p["forward"]["answer"],reverse=p["reverse"]["answer"],
            source=b["url"],review_key=key,
            reads=[{k:p[side][k] for k in ("answer","effect","line","stop","ms","inputTokens","outputTokens","userSha256")}
                   for side in ("forward","reverse")]))
    need(len(rows)==len(pred),"Unexpected prediction")
    return rows


def make_audit(notes,trace):
    rows=combine(notes,trace)
    groups={b["id"]:b["lines"] for b in notes}
    meta={k:trace[k] for k in ("started","method","elapsedMs","startupMs","harness","platform",
          "host","backend","device","weights","sourceSha256","settings","options","prompt")}
    return dict(version=1,groups=groups,rows=rows,meta=meta,row_count=len(rows),
                routes=dict(Counter(r["next_check"] for r in rows)))


def cells(row):
    return [safe("" if row[k] is None else row[k]) for k in COLUMNS]


def render(notes,trace,template,board,queue,ledger):
    audit=make_audit(notes,trace)
    need(template.count("__UPDATES_JSON__")==1,"Template needs one data slot")
    safe_json=packed(audit).replace("<",r"\u003c").replace(">",r"\u003e").replace("&",r"\u0026")
    with Path(board).open("x",encoding="utf8",newline="\n") as f:
        f.write(template.replace("__UPDATES_JSON__",safe_json))
    with Path(ledger).open("x",encoding="utf8",newline="\n") as f:
        f.write(json.dumps(audit,ensure_ascii=False,indent=2)+"\n")
    with Path(queue).open("x",encoding="utf-8-sig",newline="") as f:
        w=csv.writer(f)
        w.writerow(COLUMNS)
        w.writerows(cells(row) for row in audit["rows"])
    return dict(row_count=audit["row_count"],routes=audit["routes"])
