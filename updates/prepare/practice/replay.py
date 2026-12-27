"""Rebuild the two real deliveries from the list editor exercise in fresh folders."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
UPDATES = HERE.parent.parent
sys.path.insert(0, str(UPDATES / 'since'))
import proof_since as origin


def replay(base):
    origin.plan()
    for name, digest in {
        'PLAN.md': 'f3e6f00105be072ccd3e79ae654bc1d7c93b6b7f0546b570b44f3bebaf14cbe7',
        'fixtures.json': '45a16f15cb8d653d7cb0dceaca1f8d2fa28d8878cc1d2eff16ec12bf11bd0094',
        'records.json': '9419dd1b7559bf46a213e7acfa48d431b76314d3fe9beabf431a42e7f34c05fe',
        'results.json': '0654c5afc5360f983c50e4a0e7689804328b32dcbef6c01186af18bfbaad41f5',
    }.items():
        origin.need(origin.check(HERE / name) == digest, 'Changed practice record ' + name)
    fixed = origin.load(HERE / 'fixtures.json')
    packets = origin.load(HERE / 'records.json')
    prompt = origin.load(UPDATES / 'challenge/trace.json')['prompt']
    first, change = fixed['first'], [fixed['next'][1]]
    origin.need(fixed['next'] == [first[0], *change] and fixed['removed'] == change,
                'Unexpected list edits')
    template = (UPDATES / 'page.html').read_text('utf8')
    started = origin.load(HERE / 'results.json')['checkedAt']
    base.mkdir()
    summary = {}
    for name, notes in [('first', first), ('change', change)]:
        root = base / name
        root.mkdir()
        data = packets[name]
        trace = data['trace']
        origin.need(trace['started'] > started, 'Unexpected launch order')
        started = trace['started']
        origin.need(trace['prompt'] == origin.prompt_id(prompt), 'Prompt mismatch')
        trace['prompt'] = prompt
        origin.put(root / 'bulletins.json', notes)
        for k in ('trace', 'receipt', 'controls'):
            origin.put(root / (k + '.json'), data[k])
        origin.render(notes, trace, template, root / 'updates.html', root / 'queue.csv', root / 'audit.json')
        summary[name] = origin.read_checked(root)
    return summary


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise ValueError('Provide one new folder for the replay.')
    print(json.dumps(replay(Path(sys.argv[1])), ensure_ascii=True, allow_nan=False))
