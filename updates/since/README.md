# Who replied since the last check?

[Try the comparison](https://chenruixu728-wq.github.io/offer-or-ask/since.html#V01) · [See the 23 rows](changes.csv) · [Read the plan](PLAN.md) · [Back to Offer or Ask?](../../README.md)

An organizer posts again. A volunteer asks about an opening. An applicant follows up on their own question. All three give you a new comment. Only the first one can tell you that the team is full.

## Three stops in the demo

1. [V01 · The team is full](https://chenruixu728-wq.github.io/offer-or-ask/since.html#V01). Read the volunteer call and the organizer's later comment side by side. The invitation was for a specific event. A future round is a separate decision.
2. [P33 · A false invitation](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P33). Both readings identify an opening. The volunteer is expressing interest. Expand **Inspect both Spark readings**. Each arrow points to the same line in the original order. Choose **Waiting** and **Line 2**, record it, then compare with the example judgment. Export the CSV. The two model answers and your choice have separate columns.
3. [P13 · The applicant followed up](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P13). Compare the account note and timestamps. The same person wrote again 11 minutes and 46 seconds later. The pair disagrees. The publisher did not make a decision in that message.

For another counterexample, see [P35](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P35). The project author wrote a real update about a different topic. Switch to the second task in that message to check it too.

## What gets measured

The question is whether we can read only changed tasks **when a full earlier delivery already exists**. Each target costs two calls to the same local Spark model, with the statement order reversed on the second call. Reuse is determined by exact input comparisons before any classification. The full later run provides a direct check against reuse.

| Local launch | Messages | Tasks | Calls | Elapsed | Startup included | Exact | Held | Agreed incorrectly |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Earlier](records/earlier.json) | 17 | 20 | 40 | 123.915 s | 1.376 s | 12 | 4 | 4 |
| [Changes and additions](records/delta.json) | 10 | 12 | 24 | 108.998 s | 1.134 s | 6 | 3 | 3 |
| [Full later check](records/later.json) | 18 | 22 | 44 | 174.442 s | 1.324 s | 13 | 5 | 4 |

Combining the ten retained tasks with the twelve new readings reproduced **22 of 22** complete-run results. This comparison includes both normalized replies, cited lines, stop codes, routing decisions and wording flags. It excludes timings and trace IDs. Only **13 of 22** matched the internal reference on both status and line. Five were held. Both methods agreed on the same four mistakes, [P05](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P05), P33, [P31](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P31) and [P19](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P19). One mistake was retained from the earlier delivery.

For someone with the earlier results, this check used 20 fewer new calls and 65.444 fewer seconds of measured inference. Starting from scratch, doing the earlier and incremental runs would cost **64 calls**. A person who needs only the later list could use the 44-call full run. Each launch ran once with its own startup. Elapsed time excludes verification, export and human reading.

**Scope.** These are constructed snapshots of selected public conversations on different dates. The sample partly reuses the [earlier field study](../field/README.md). Counts and timing describe one exercise. The issue date is the creation date, and the text can include subsequent edits. All inputs are English paraphrases. The source links let readers check the originals. Two of the eight later comments come from the same applicant or contributor who asked the earlier question. Three comments are marked as publisher messages. One of those concerns a separate topic. The counts describe the supplied sources, with no evidence about an inbox, selection or payment.

OpenAI Codex prepared the [labels](key.json), [speaker notes](notes.json), implementation and tests. There was no independent annotator. Author matches are manual fixture annotations. The model never receives them, the answer key, earlier decisions, links, role labels or dates. Its inputs are the task focus, numbered statements and the fixed instruction. The [local plan](plan.json) records a time and digests before these launches. It has no outside timestamp.

## Reproduce the example offline

Extract the project ZIP. Open [index.html](index.html) locally or run these commands at the repository root with Node 20+ and Python 3.11+. No model or packages are needed for this check. Use a new output directory each time. Use `python3` where needed.

```sh
node updates/since/desk.mjs --example replay
node --test updates/since/test.mjs
node updates/check.mjs
```

The verifier restores each compact run using the unchanged [anchor instruction](../challenge/trace.json). It recreates the original delivery and checks the input, prompt digests, citations, table, embedded ledger, file hashes, executor operations and negative controls. The tests compare the generated HTML, CSV and source list to the published files byte for byte. These are internal consistency checks. They do not authenticate who ran a model or who wrote a post.

To try the operational path with recorded deliveries, including the case where no tasks change, run these commands.

```sh
python -I -B updates/since/proof_since.py --restore earlier yesterday
python -I -B updates/since/proof_since.py --restore delta changes
node updates/since/desk.mjs plan yesterday updates/since/later.json preview
node updates/since/desk.mjs merge yesterday updates/since/later.json changes review
node updates/since/desk.mjs live yesterday yesterday/bulletins.json unchanged
```

The merged report omits study notes and simulated reviewer choices. The last command reuses all readings and starts no model.

## Use your own files

Prepare the [pinned Harness, local model and Python environment](../docs/RUN.md). Use the same settings and runtime for both launches. The command never downloads missing weights. A first model download requires the computer owner's permission. Keep all private inputs, outputs and logs outside a public checkout.

```sh
node updates/run.mjs live first.json yesterday
node updates/since/desk.mjs plan yesterday current.json preview
node updates/since/desk.mjs live yesterday current.json today
```

The local runtime is Spark-X2.6-1.7B Q4_K_M from [model revision 547ea7e](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81), run through [SparkACEHarness 241b2d5](https://github.com/XHToken/spark-ace-harness/tree/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6). The recorded runs used Windows x64, an RTX 5060 Ti, Vulkan0, Node 26.13.1 and Python 3.13.17. Temperature was zero, seed 37 and context 4096. The Harness starts the loopback runtime and executes the declared [review operation](../skill/operations.json) on each freshly read batch. The comparison is downstream of those deliveries.

- Follow the [example input](earlier.json). Give each bulletin a stable ID, UTC time to the second, a GitHub issue, pull request or comment URL, a role, two to six distinct statements and one or more targets. Mark uncertain speakers as `other`. Empty links are for practice. Use distinct target IDs that start with a letter. Each snapshot supports 1–60 bulletins and at most 120 targets. The tool cannot discover missing messages or verify accounts.
- Inspect `preview/delta.json` if present. It contains only changed and added targets. The live command computes the plan again. Open `today/review/index.html`. A missing task stays in the CSV with unknown availability. A fresh launch can yield different answers.
- A [field review](../field/README.md) JSON from the exact earlier full run is an optional final argument to `plan`, `merge` or `live`. The example simulates 20 earlier choices from the earlier key. Ten survive for reference and ten retire. Saved decisions in this comparison have their own format. They belong to this pair of inputs and traces. Loading progress fills only missing choices.
- A reading can be reused only for an identical task ID, focus, bulletin ID, URL, timestamp, role and ordered statements. The tool recalculates sibling flags across the complete current message. A newer timestamp alone cannot establish a new comment. A source switch, backdated message, edit and removal each get a separate label.
- This command compares two snapshots. For a third check and beyond, [continue a watch list](../watch/README.md#continue-your-own-list) using the original full delivery and matching changed batches. Keep the original files. Both the page and the CSV contain input text. Human choices stay in the tab until saved. Only opening a source link leaves the local viewer.
