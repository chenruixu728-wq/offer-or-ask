"""Rebuild the two new local deliveries without a model or any network calls."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
SINCE = HERE.parent / 'since'
sys.path.insert(0, str(SINCE))
import proof_since as origin

FILES = ('PLAN.md', 'fourth.json', 'batch.json', 'expected.json',
         '../since/plan.json', '../since/plan.mjs', '../since/records/earlier.json',
         '../since/records/delta.json', '../since/earlier.json', '../since/later.json',
         '../since/key.json', '../since/proof_since.py')
TASKS = ('batch', 'fourth')
FROZEN = '23ac9bf20c93d14e67e577a9f0f584195f8b2f866a10e1b7c3b05b69ae3d9089'


def plan():
    origin.plan()
    origin.need(origin.check(HERE / 'plan.json') == FROZEN, 'Changed fourth-check plan')
    fixed = origin.load(HERE / 'plan.json')
    origin.need(set(fixed['manifest']) == set(FILES), 'Unexpected plan contents')
    for name in FILES:
        origin.need(origin.check(HERE / name) == fixed['manifest'][name],
                    'Changed fourth-check input ' + name)
    return fixed


def verified_prompt(name, trace):
    origin.need(name in TASKS, 'Unknown recording')
    fixed = plan()
    origin.need(trace['started'] > fixed['fixedAt'], 'Unexpected launch time')
    origin.need(trace['sourceSha256'] == fixed['manifest'][name + '.json'], 'Different snapshot')
    anchor = origin.load(SINCE.parent / 'challenge/trace.json')
    origin.need(trace['prompt'] == origin.prompt_id(anchor['prompt']), 'Changed prompt')
    return anchor['prompt']


def save(name, folder):
    origin.read_checked(folder)
    with TemporaryDirectory() as temp:
        root = Path(temp)
        origin.snapshot(folder, root)
        packet = {k: origin.load(root / (k + '.json')) for k in ('trace', 'receipt', 'controls')}
        packet['trace']['prompt'] = origin.prompt_id(packet['trace']['prompt'])
        verified_prompt(name, packet['trace'])
        origin.put(HERE / 'records' / (name + '.json'), packet)


def restore(name, root):
    if name in ('earlier', 'delta'):
        origin.restore(name, root)
    else:
        origin.need(name in TASKS, 'Unknown recording')
        packet = origin.load(HERE / 'records' / (name + '.json'))
        trace = packet['trace']
        trace['prompt'] = verified_prompt(name, trace)
        (root / 'bulletins.json').write_bytes((HERE / (name + '.json')).read_bytes())
        for k in ('trace', 'receipt', 'controls'):
            origin.put(root / (k + '.json'), packet[k])
        origin.render(origin.load(root / 'bulletins.json'), trace,
                      (SINCE.parent / 'page.html').read_text('utf8'),
                      root / 'updates.html', root / 'queue.csv', root / 'audit.json')
    return origin.read_checked(root)


def main(args):
    if len(args) == 3 and args[0] == '--pack':
        return save(args[1], Path(args[2]))
    if len(args) == 2 and args[0] == '--replay':
        plan()
        base = Path(args[1])
        base.mkdir()
        results = {}
        for name in ('earlier', 'delta', *TASKS):
            folder = base / name
            folder.mkdir()
            results[name] = restore(name, folder)
        starts = [result['started'] for result in results.values()]
        origin.need(starts == sorted(set(starts)), 'Unexpected launch order')
        origin.need(len({v['recipeSha256'] for v in results.values()}) == 1, 'Different runtime')
        print(json.dumps(results, ensure_ascii=True, allow_nan=False))
        return
    raise ValueError('Use --replay NEW_FOLDER')


if __name__ == '__main__':
    main(sys.argv[1:])
