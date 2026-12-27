# Which messages should I open first?

[Try the English review](https://chenruixu728-wq.github.io/offer-or-ask/field.html) · [Open the CSV](review.csv) · [See the original plan](https://github.com/chenruixu728-wq/offer-or-ask/tree/81ae862c2b36a851fd026b61b52570baeb429776/updates/field) · [Inspect every answer](results.json)

A [plugin contributor](https://github.com/MiniMax-AI/MiniMax-Code-Plugins/issues/71) asks whether the registry still accepts submissions. Local Spark reads the question twice and calls it an invitation both times. A person following that advice could start work on the strength of another applicant's question.

## Check one case in a minute

1. Open [index.html](index.html) locally. Choose **Inspect possible false invitations**. This view crosses the eight-source budget. Select the plugin registry source and then **Plugin registry submissions** (P23).
2. Compare the two replies. Both say `open 2`. The person asking the question supplies no decision from the maintainer. The Harness skill keeps the row on its `writer` route because the author was marked as another contributor. It requires a publisher label and a link to route an invitation to `recheck`.
3. Choose **Question or pending**, **Line 2**, and **Record**. Reveal the key. The model readings stay intact. Export the CSV and inspect the human decision alongside them.
4. Try **Newest first** or move the slider to 11. The first eleven priority links include the four mistaken invitations. The eight-link cutoff was fixed before the run. Eleven is an observation after scoring.

## What the review exposed

**The same eight-source limit gave two different kinds of coverage.** One source costs one slot even when the reader checks several items. The count includes both unanswered items and wrong agreements. Seeing an item does not mean someone has corrected it.

| Order | Links | Items | Held | Wrong pairs | Exact pairs | Links with a problem |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Priority | 8 | 15 | 10 | 0 | 5 | 8 |
| Newest | 8 | 13 | 5 | 1 | 7 | 4 |
| Either | 24 | 40 | 10 | 7 | 23 | 14 |

Priority brought **10 of 17** unresolved or wrong items into view, compared with **6 of 17** by date. It missed all seven wrong agreements at that cutoff. The earlier [wording check](../review/conflicts.mjs) flagged none of them. The separate invitation view shows four items where the paired answer is open and the source lacks publisher attribution or a link. All four were wrong in this run. This view was added after seeing the results. Its count is separate from the fixed comparison.

| Exact status and original statement | 32 named items | 8 missing topics | All 40 |
| --- | ---: | ---: | ---: |
| [Word overlap and keywords](../tests/compare.py) | 14 | 7 | 21 |
| Spark, original order | 22 | 4 | 26 |
| Spark, reverse order | 22 | 4 | 26 |
| Spark, both orders agree | 19 | 4 | 23 |

Spark agreed on 30 items, including seven mistakes. Seven items had at least one unusable reply (nine replies in all), and three had conflicting answers. The two-pass rule sacrifices coverage. On missing topics the simpler comparator did better.

None of the four false invitations passed the publisher-and-link check. The labels about who wrote each notice came from the input. Incorrect role metadata could defeat that check. The nine invitations that reached `recheck` still require a person to verify the scope, availability and terms.

## What the data represents

- [24 different public sources](sources.json) with search hints, rewritten into [short English statements](notices.json). The links identify the original issues or comments, which may change. The numbered lines point to the rewrites. Dates describe the source when collected.
- Selection was deliberate. The examples include eight invitations, eight questions and eight selections or closures. Eight extra checks bring in a topic from a different message. The 40 checks share 24 contexts. There is no estimate of general accuracy, time saved, or actual earnings.
- OpenAI Codex prepared the rewrites, role labels and [key](key.json) before inference and wrote the [case notes](notes.json) after scoring. No independent adjudication. P12 is debatable. If a paid trie tutorial counts as funded documentation, changing its expected answer to wait on line 1 moves the keyword score from 21 to 20 and the first pass from 26 to 27. The unusable reverse reply keeps the pair on hold. The published results retain the original key.
- The [plan and hashes](before.json) were committed locally before this single run and published with the results. A timestamp on this machine is not an independent registration service.

## Replay without a model

From the extracted project root with Node 20.20.2 or newer and Python 3.11 or newer on your path, use a fresh destination.

```sh
node updates/check.mjs
node updates/field/queue.mjs --example my-review
```

Open `my-review/index.html`. The checks rebuild the results, the HTML and all 40 CSV rows. To unpack the original delivery into another new directory, use `python -I -B updates/field/record.py --restore my-delivery` (or `python3`). A recording replays answers. It does not make new predictions.

[record.json](record.json) stores the 80 normalized replies, timings, stop codes, controls and Harness receipt. Free-form model text and internal reasoning are omitted. The saved prompt identifier points to the exact [earlier anchor instruction](../challenge/trace.json) by SHA-256. [record.py](record.py) checks the recipe, rebuilds the original delivery and verifies eight file digests. Changing an input while awaiting approval produced no outputs. An altered CSV that met the Harness structure check failed independent field verification. The ranked review and its separate human choices are downstream of the receipt.

## Run on another batch

Follow the [pinned Harness and GGUF setup](../docs/RUN.md) before a live run. The example uses the recorded input. Replace it with your own bulletin file when ready. Every destination must be new.

```sh
node updates/run.mjs live updates/field/notices.json my-run
node updates/field/queue.mjs my-run my-workspace
```

This second command also accepts an existing verified delivery. Custom runs have no study key, scores or examples. JSON progress belongs to the exact source **and** trace. Import adds missing choices and keeps existing decisions. Both CSV buttons include the remaining items, even when the page shows just one source. Treat exports as private. They contain source text. Links open GitHub only when selected.

**One measured run.** Windows x64, RTX 5060 Ti, 32 GB system RAM, Vulkan0, Node 26.13.1, Python 3.13.17. Spark-X2.6-1.7B Q4_K_M revision `547ea7e236a6021ff027eab8e393f1bc38b6de81`, SparkACEHarness `241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6`. Context 4096, temperature 0, seed 37, 99 requested GPU layers, generation acceleration off. Inference took 272.817 seconds including 1.355 seconds of startup, excluding download, delivery and review. A fresh run can differ.
