"""Reopen a complete delivery. Return only data from the verified snapshot."""
from contextlib import redirect_stdout
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys

HERE = Path(__file__).resolve().parent
UPDATES = HERE.parent
sys.path.insert(0, str(UPDATES))
from verify import check, load, verify
from bulletin import need, render

NAMES = ('bulletins.json', 'trace.json', 'audit.json', 'receipt.json',
         'controls.json', 'updates.html', 'queue.csv')


def put(path, data):
    with path.open('x', encoding='utf8', newline='\n') as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + '\n')


def prompt_id(prompt):
    return 'sha256/' + sha256(prompt.encode('utf-8')).hexdigest()


def replay(root):
    """Restore the one repeated prompt, then reproduce the three files in the receipt."""
    fixed = load(HERE / 'before.json')
    for name in ('PLAN.md', 'new-batch.json', 'answer-key.json', 'conflicts.mjs'):
        need(check(HERE / name) == fixed['manifest'][name], 'Plan changed: ' + name)
    data = load(HERE / 'record.json')
    trace = data['trace']
    prior = load(UPDATES / 'challenge/trace.json')
    need(trace['prompt'] == prompt_id(prior['prompt']), 'Different prompt')
    trace['prompt'] = prior['prompt']
    for field in ('method', 'settings', 'options', 'weights', 'harness', 'backend'):
        need(trace[field] == prior[field], 'Different inference recipe: ' + field)
    need(trace['started'] > fixed['fixedAt'], 'Unexpected recording order')
    (root / 'bulletins.json').write_bytes((HERE / 'new-batch.json').read_bytes())
    put(root / 'trace.json', trace)
    for name in ('controls', 'receipt'):
        put(root / (name + '.json'), data[name])
    render(load(root / 'bulletins.json'), trace, (UPDATES / 'page.html').read_text('utf8'),
           root / 'updates.html', root / 'queue.csv', root / 'audit.json')


def snapshot(source, root):
    if source == '--example':
        replay(root)
    else:
        for name in NAMES:
            with (Path(source) / name).open('rb') as f:
                buf = f.read(8_388_609)
            need(len(buf) <= 8_388_608, 'Delivery file exceeds 8 MiB')
            (root / name).write_bytes(buf)
    with redirect_stdout(sys.stderr):
        report = verify(root)
    return dict(notes=load(root / 'bulletins.json'), rows=report['rows'],
                sourceSha256=check(root / 'bulletins.json'), traceSha256=check(root / 'trace.json'),
                started=report['meta']['started'], elapsedMs=report['meta']['elapsedMs'])


def main(args):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        if len(args) == 1:
            print(json.dumps(snapshot(args[0], root), ensure_ascii=True, allow_nan=False))
        elif len(args) == 2 and args[0] == '--pack-example':
            info = snapshot(args[1], root)
            need(info['sourceSha256'] == check(HERE / 'new-batch.json'), 'Unexpected example')
            data = {k: load(root / (k + '.json')) for k in ('trace', 'receipt', 'controls')}
            data['trace']['prompt'] = prompt_id(data['trace']['prompt'])
            put(HERE / 'record.json', data)
        else:
            raise ValueError('Expected --example or a verified delivery directory')


if __name__ == '__main__':
    main(sys.argv[1:])
