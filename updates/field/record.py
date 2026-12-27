"""Check an archived pair run and restore the exact files without re-running the model."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys

HERE = Path(__file__).resolve().parent
UPDATES = HERE.parent
sys.path[:0] = [str(UPDATES / 'review'), str(UPDATES / 'tests')]
from proof import snapshot, prompt_id, need, put, load, check, render
from compare import overlap

FILES = (
    'PLAN.md', 'priority.mjs', 'notices.json', 'key.json', 'sources.json',
    '../infer.mjs', '../tests/compare.py', '../review/conflicts.mjs', '../input.mjs',
    '../skill/bulletin.py', '../run.mjs', '../delivery.mjs', '../page.html',
    '../verify.py', '../../lib/shared.mjs',
)


def plan():
    fixed = load(HERE / 'before.json')
    need(set(fixed['manifest']) == set(FILES), 'Different plan files')
    for name in FILES:
        need(check(HERE / name) == fixed['manifest'][name], 'Plan changed for ' + name)
    return fixed


def recipe(trace):
    fixed = plan()
    prior = load(UPDATES / 'challenge/trace.json')
    need(trace['sourceSha256'] == fixed['manifest']['notices.json'], 'Wrong collection')
    need(trace['started'] > fixed['fixedAt'], 'Unexpected recording order')
    need(trace['prompt'] == prompt_id(prior['prompt']), 'Different prompt')
    for name in ('method', 'settings', 'options', 'weights', 'harness', 'backend'):
        need(trace[name] == prior[name], 'Changed recipe for ' + name)
    return prior['prompt']


def pack(folder):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        snapshot(folder, root)
        data = {k: load(root / (k + '.json')) for k in ('trace', 'receipt', 'controls')}
        trace = data['trace']
        trace['prompt'] = prompt_id(trace['prompt'])
        recipe(trace)
        put(HERE / 'record.json', data)


def restore(root):
    data = load(HERE / 'record.json')
    trace = data['trace']
    trace['prompt'] = recipe(trace)
    (root / 'bulletins.json').write_bytes((HERE / 'notices.json').read_bytes())
    for k in ('trace', 'receipt', 'controls'):
        put(root / (k + '.json'), data[k])
    render(load(root / 'bulletins.json'), trace, (UPDATES / 'page.html').read_text('utf8'),
           root / 'updates.html', root / 'queue.csv', root / 'audit.json')


def example():
    with TemporaryDirectory() as source, TemporaryDirectory() as temp:
        restore(Path(source))
        info = snapshot(source, Path(temp))
        trace = load(Path(temp) / 'trace.json')
        info['baseline'] = {t['id']: overlap(t['focus'], n['lines'])
                            for n in info['notes'] for t in n['targets']}
        info['startupMs'] = trace['startupMs']
        print(json.dumps(info, ensure_ascii=True, allow_nan=False))


if __name__ == '__main__':
    args = sys.argv[1:]
    if args == ['--example']:
        example()
    elif len(args) == 2 and args[0] == '--pack':
        pack(args[1])
    elif len(args) == 2 and args[0] == '--restore':
        dest = Path(args[1])
        dest.mkdir()
        restore(dest)
        with TemporaryDirectory() as tmp:
            snapshot(str(dest), Path(tmp))
    else:
        raise SystemExit('Use --example, --pack RUN or --restore NEW_FOLDER')
