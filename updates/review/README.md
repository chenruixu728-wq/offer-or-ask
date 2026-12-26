# Take a second look

[Try the English desk](https://chenruixu728-wq.github.io/offer-or-ask/second-look.html) or open [index.html](index.html) from the extracted project. Read a notice, choose a status and supporting sentence, then reveal what Spark said in each order. The CSV keeps the recorded answer and your choice in separate columns.

## Where I would hesitate

A volunteer has already signed up for the morning tour. Would you still send a pitch? Both Spark readings said the shift was open and both pointed to the right sentence. The extra check also missed it. The [key](answer-key.json) treats that shift as allocated. Someone should still ask whether a second volunteer is needed.

In the evening, someone explicitly asks for an editor and rates. Both readings say to wait. This time the check sends the item back for review. The same note produces two different failure modes.

## What changed

Two mistakes in the [earlier 32 items](../tests/FRESH.md) motivated a small, optional check. The model had attached the status of French captions to a different job and overlooked a request for a quote. Those two examples helped design the rule. They do not count as new evidence for it.

For each pair that agrees on status and original sentence, [the extra check](conflicts.mjs) asks four questions.

- Does an item marked absent appear by name?
- Does the citation name a different item while missing this item's distinguishing words?
- Is a call for work being treated as pending?
- Does a supposed opening cite closure language?

It only requests another look. It never changes a model answer, fills in an incomplete read or overrides a writer check. A flag depends on the other targets named in the same bulletin. An unflagged pair can still be wrong.

## What it cost

[The plan](PLAN.md), [inputs](new-batch.json), rules and labels were committed locally in [fae155b](https://github.com/chenruixu728-wq/offer-or-ask/commit/fae155badcaf4ff8dfbbf14b253189066ed479b1) before this inference run. [before.json](before.json) lists the four file hashes. They were published with the results. The commit and timestamps are a project record. They have no independent timestamp authority.

| Same 48 targets | Original pairing | With the extra check |
| --- | ---: | ---: |
| Correct status **and** original line retained | 32 | 32 |
| Incorrect pairs retained | 5 | 1 |
| Pairs retained | 37 | 33 |
| Manual review due to unusable replies or disagreements | 11 | 11 |
| New requests for review | 0 | 4 |
| Total held for these reasons | 11 | 15 |

The 11 original holds include seven unusable pairs and four disagreements. Speaker checks and practice labels remain in force even on retained pairs. A manual check does not guarantee a correct decision. The rule met the preset threshold of finding at least one wrong agreement at a cost of at most two correct ones.

| Item | Two reads agreed on | Internal key | Outcome |
| --- | --- | --- | --- |
| R07 · Search latency fix | Allocated, line 2 | No mention | The cited journal speedup was a different change |
| R14 · Morning audio tour | Invited, line 1 | Allocated, line 1 | Missed, as described above |
| R16 · Evening audio tour | Pending, line 2 | Invited, line 2 | A request for an editor triggered review |
| R18 · Windows handbook | Pending, line 2 | No mention | The citation concerned the installer |
| R37 · Sports outro | Allocated, line 1 | No mention | The citation concerned another recording |

[Inspect all rows](review.csv) · [Inspect the recorded replies and receipt](record.json)

The first eight targets paraphrase [a maintainer's invitation](https://github.com/xw19980224/a02-boot-scaffold/issues/1) and [a staging update](https://github.com/HiveForensics-AI/knolo-core/issues/294#issuecomment-8088849091). An invitation to propose a change does not establish payment. A staging merge does not establish a prize. The other forty targets are fictional. OpenAI Codex wrote the inputs, key and checks. Four targets share each of twelve notes. The test deliberately includes similar names. Its rate cannot predict results on unrelated work.

## Check the files offline

From the project root, use Node and Python 3. No package installation or model is required to replay this recording.

```sh
node updates/check.mjs
node updates/review/desk.mjs --example new-review
```

The recording holds all 96 parsed response records, their order, timings, controls and Harness receipt. Unusable replies are represented by a missing answer and a stop reason. Free-form model text and internal reasoning are omitted. To avoid duplicating a prompt, the stored prompt field points by SHA-256 to the exact text in the previous [anchor trace](../challenge/trace.json). The verifier restores it, regenerates the underlying delivery in a temporary directory and checks the input and output digests against the receipt. It then reconstructs the new review and compares the HTML and CSV byte for byte. The review step is separate from the original Harness receipt.

For your own full delivery, substitute the directory produced by the [live instructions](../docs/RUN.md). The output directory must be new. The command makes a temporary snapshot of seven files and checks it before writing the result. The directory receives an English desk and a CSV without the sample key. Input text stays in its original language.

```sh
node updates/review/desk.mjs updates/demo review-from-demo
```

## Repeat with the model

Follow the [download, integrity and setup instructions](../docs/RUN.md) first. Only start a new run if you want to use the local model. The example above replays the original measurement.

```sh
node updates/run.mjs live updates/review/new-batch.json runs/my-check
node updates/review/desk.mjs runs/my-check runs/my-review
```

This run used local Spark-X2.6-1.7B Q4_K_M through SparkACEHarness on Windows x64, Vulkan0, context 4096, temperature 0 and seed 37. The revision, backend, model hash and options match the earlier anchor run. The 96 replies took 288.364 seconds including runtime startup. This measures one local inference run. The time excludes delivery, later review and downloading. Hardware and runtime differences can change outputs.

An offline desk holds choices only in memory. The CSV includes your selections and the supplied statements. Treat the HTML, CSV and source files as private if the input is sensitive. No remote model is contacted. Opening a linked source visits GitHub.
