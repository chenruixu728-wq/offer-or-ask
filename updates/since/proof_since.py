"""Reopen native Harness deliveries or replay the three compact historical records."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import json
import sys

HERE = Path(__file__).resolve().parent
UPDATES = HERE.parent
sys.path.insert(0, str(UPDATES / 'review'))
from proof import snapshot, prompt_id, need, put, load, check, render, NAMES

FILES = (
    'PLAN.md', 'earlier.json', 'later.json', 'delta.json', 'key.json', 'notes.json', 'plan.mjs',
    '../infer.mjs', '../input.mjs', '../run.mjs', '../delivery.mjs', '../skill/operations.json',
    '../skill/bulletin.py', '../page.html', '../verify.py', '../review/proof.py', '../review/desk.mjs',
    '../review/conflicts.mjs', '../field/export.mjs', '../challenge/trace.json', '../../lib/shared.mjs',
)
RUNS = ('earlier', 'delta', 'later')
RECIPE = ('kind', 'method', 'weights', 'harness', 'platform', 'host', 'backend', 'device',
          'layout', 'settings', 'options', 'loopback', 'prompt')


def plan():
    need(check(HERE / 'plan.json') == '4148ae80ccf008fdec6e4e857e6a71f2405b9a1f7ebb64e06a481a0de5c1fb97',
         'The recorded plan changed')
    fixed = load(HERE / 'plan.json')
    need(set(fixed['manifest']) == set(FILES), 'Unexpected plan contents')
    for name in FILES:
        need(check(HERE / name) == fixed['manifest'][name], 'Changed plan input ' + name)
    return fixed


def original_prompt(name, trace):
    need(name in RUNS, 'Unknown example')
    fixed = plan()
    need(trace['started'] > fixed['fixedAt'], 'Unexpected recording order')
    need(trace['sourceSha256'] == fixed['manifest'][name + '.json'], 'Wrong messages')
    anchor = load(UPDATES / 'challenge/trace.json')
    need(trace['prompt'] == prompt_id(anchor['prompt']), 'Changed anchor')
    for field in ('method', 'weights', 'harness', 'backend', 'settings', 'options'):
        need(trace[field] == anchor[field], 'Unexpected ' + field)
    return anchor['prompt']


def pack(name, source):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        snapshot(source, root)
        data = {k: load(root / (k + '.json')) for k in ('trace', 'receipt', 'controls')}
        trace = data['trace']
        trace['prompt'] = prompt_id(trace['prompt'])
        original_prompt(name, trace)
        put(HERE / 'records' / (name + '.json'), data)


def restore(name, root):
    need(name in RUNS, 'Unknown example')
    data = load(HERE / 'records' / (name + '.json'))
    trace = data['trace']
    trace['prompt'] = original_prompt(name, trace)
    (root / 'bulletins.json').write_bytes((HERE / (name + '.json')).read_bytes())
    for k in ('trace', 'receipt', 'controls'):
        put(root / (k + '.json'), data[k])
    render(load(root / 'bulletins.json'), trace, (UPDATES / 'page.html').read_text('utf8'),
           root / 'updates.html', root / 'queue.csv', root / 'audit.json')


# These are the unchanged executor files and controls from the earlier challenge
# at the same pinned revision. Check declared roles and calls as well as digests.
def contract(root, trace):
    challenge = UPDATES / 'challenge'
    reference = load(challenge / 'receipt.json')
    data = load(root / 'receipt.json')
    need(set(data) == set(reference), 'Unexpected receipt fields')
    for name in ('calls', 'contentCheck', 'deliveryCheck'):
        need(data[name] == reference[name], 'Changed delivery step ' + name)
    receipt, expected = data['receipt'], reference['receipt']
    need(set(receipt) == set(expected), 'Unexpected operation fields')
    for name in ('operation', 'version', 'parameters', 'mutations'):
        need(receipt[name] == expected[name], 'Wrong operation field ' + name)
    for group in ('inputs', 'outputs', 'executor'):
        entries = receipt[group]
        want = expected[group]
        need(all(set(item) == {'path', 'sha256'} for item in entries), 'Bad file fields')
        need(sorted(item['path'] for item in entries) == sorted(item['path'] for item in want),
             'Changed file list ' + group)
    need(sorted((e['path'], e['sha256']) for e in receipt['executor']) ==
         sorted((e['path'], e['sha256']) for e in expected['executor']), 'Changed executor file')
    need(load(root / 'controls.json') == load(challenge / 'controls.json'), 'Changed negative controls')
    anchor = load(challenge / 'trace.json')
    for name in ('kind', 'method', 'prompt', 'options', 'weights', 'harness'):
        need(trace[name] == anchor[name], 'Unexpected local recipe field ' + name)
    start, elapsed = trace['startupMs'], trace['elapsedMs']
    need(type(start) is int and type(elapsed) is int and 0 <= start <= elapsed, 'Invalid run duration')
    # The browser never loads the old HTML. Rebuild all three outputs in isolation
    # so an accidental edit plus an updated receipt also fails.
    with TemporaryDirectory() as temp:
        tmp = Path(temp)
        render(load(root / 'bulletins.json'), trace, (UPDATES / 'page.html').read_text('utf8'),
               tmp / 'updates.html', tmp / 'queue.csv', tmp / 'audit.json')
        for name in ('updates.html', 'queue.csv', 'audit.json'):
            need(check(tmp / name) == check(root / name), 'Changed rendered output ' + name)


def read_checked(source):
    for name in NAMES:
        path = Path(source) / name
        need(path.is_file() and not path.is_symlink(), 'Expected ordinary delivery file ' + name)
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        info = snapshot(source, root)
        trace = load(root / 'trace.json')
        need(trace['method'] == 'anchor' and trace['loopback'] is True, 'Expected local anchor readings')
        contract(root, trace)
        recipe = {k: trace[k] for k in RECIPE}
        encoded = json.dumps(recipe, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()
        info['recipeSha256'] = sha256(encoded).hexdigest()
        info['receiptSha256'] = check(root / 'receipt.json')
        info['startupMs'] = trace['startupMs']
        return info


def example():
    runs = {}
    for name in RUNS:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            restore(name, root)
            runs[name] = read_checked(root)
    starts = [r['started'] for r in runs.values()]
    need(starts == sorted(set(starts)), 'Unexpected launch sequence')
    return runs


def main(args):
    if len(args) == 3 and args[0] == '--pack':
        pack(args[1], args[2])
    elif len(args) == 3 and args[0] == '--restore':
        root = Path(args[2])
        need(args[1] in RUNS, 'Unknown example')
        root.mkdir()
        restore(args[1], root)
        read_checked(root)
    elif args == ['--example']:
        print(json.dumps(example(), ensure_ascii=True, allow_nan=False))
    elif len(args) == 2 and args[0] == '--delivery':
        print(json.dumps(read_checked(Path(args[1]).resolve()), ensure_ascii=True, allow_nan=False))
    else:
        raise ValueError('Expected --example or --delivery RUN_FOLDER')


if __name__ == '__main__':
    main(sys.argv[1:])
