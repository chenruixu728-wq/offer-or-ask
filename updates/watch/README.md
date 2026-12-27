# The fourth check

[Open the four-check example](https://chenruixu728-wq.github.io/offer-or-ask/watch.html#P13) · [Downloadable rows](changes.csv) · [Plan](PLAN.md) · [Full comparison](comparison.json)

**A new message asks how the bounty would be paid. Has the publisher made an offer?**

Open [P13](https://chenruixu728-wq.github.io/offer-or-ask/watch.html#P13). The author of the [new comment](https://github.com/bad-antics/lateralus-lang/issues/180#issuecomment-6963064047) is another participant. Both local Spark readings point to line 1 as an invitation. Line 2 is a question. Choose **Waiting** and **Line 2**, then **Record**. Export the CSV. The new choice appears next to the original readings, which remain unchanged.

## Try three other records

Extract the project ZIP and open [index.html](index.html) offline. Pick a check number to see the message, the local reading and any simulated decision at that point.

- **Author reply**. A project author asked for contributor credit. Neither tracked job is mentioned. Both task rows are held. A publisher label alone cannot tell you which task changed.
- **Saved correction**. A volunteer in P33 expresses interest. The example reviewer chose Waiting in check 2. That choice survives two more checks, alongside a model result that still reads as open.
- **Returning task**. P32 drops out of the list twice. It returns with the same text. The old decision stays retired. The new reading points to check 4, even though the message dates back to August.

**Unconfirmed** selects message groups with at least one apparent opening where the supplied publisher label or source link is missing. In this example, six pairs read as open. P13, P31 and P33 lack a publisher label. All three were incorrect openings in the internal key. Two other incorrect pairs, P05 and P19, fall outside that filter. Check the source before acting. Role labels are supplied by the person preparing the input.

## What ran

| Check | Current tasks | Reused | Fresh | Local calls | Inference including startup | Startup |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1. Original list | 20 | 0 | 20 | 40 | 123.915 s | 1.376 s |
| 2. Revised list | 22 | 10 | 12 | 24 | 108.998 s | 1.134 s |
| 3. No changes | 22 | 22 | 0 | 0 | No model launch | — |
| 4. Two later comments and a returning item | 23 | 19 | 4 | 8 | 58.525 s | 1.328 s |
| Separate check 4 refresh | 23 | 0 | 23 | 46 | 202.995 s | 1.119 s |

The first two checks reuse the [recorded runs](../since/README.md). The additional recordings are [the changed batch](records/batch.json) and [a complete refresh](records/fourth.json). P35 and P36 refer to one comment. Two later comments and a returning item therefore affect four tasks. An unchanged list still incurs local verification and file work.

All 23 paired readings, supporting lines, routes and review flags matched the complete refresh. That includes **five wrong agreements**. Twelve matched the internal status and line, and six were held. Of the four fresh tasks only P32 matched, two were held and P13 was wrong. Eleven simulated choices from previous checks remained available and three were retired. The [comparison](comparison.json) lists every ID. Timing and trace identifiers are intentionally compared separately.

Each launch used local [Spark-X2.6-1.7B Q4_K_M](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81) via [SparkACEHarness](https://github.com/XHToken/spark-ace-harness/tree/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6) on Windows with an RTX 5060 Ti, Vulkan0, Node 26.13.1 and Python 3.13.17. Spark read the statements in both orders. The Harness checked the declared local delivery. The watch command then verified the original inputs, outputs and receipts and recomputed cross-task checks on the current list. It issues no synthetic receipt for a combined view.

The timings cover one run apiece, including model startup, excluding delivery checks, file work and human review. The [plan and references](PLAN.md) preceded these two added runs. OpenAI Codex prepared the English paraphrases, role labels, answer key, simulated decisions and code. The source threads have different dates. This exercise used no private messages or independent raters. It does not measure time saved by a person or accuracy on new work.

## Reproduce offline

With Node 20+ and Python 3.11+ on the path, run these commands from the repository root. On Windows, use `python` if `python3` is unavailable. The commands below need no downloads.

```sh
node updates/watch/demo.mjs --check
node --test updates/watch/watch.test.mjs
node updates/check.mjs
```

The first command reconstructs four recorded deliveries in temporary folders, rechecks the three contributing runs against the separate full refresh and compares the page, spreadsheet, source map and results byte for byte. Use `node updates/watch/demo.mjs --write new-example` for a fresh output directory. The historical exercise includes simulated decisions. The regular watch command starts without any choices.

## Continue your own list

[Edit the full list in your browser](https://chenruixu728-wq.github.io/offer-or-ask/prepare.html) or open [the standalone file](../prepare/index.html). Import the most recent list from your watch folder. Change a message, check affected IDs and save the whole list. Compare the preview to the plan command below. The [three-step example](../prepare/README.md) shows how a first run, an updated message and a removal travel through that process.

Keep your inputs, reports and saved progress outside a public checkout. Start once with a complete trusted [local delivery](../docs/RUN.md). Use an existing output directory for `yesterday` in this example. A new watch folder must not exist yet.

```sh
node updates/watch/watch.mjs start yesterday watch
node updates/watch/watch.mjs plan watch current.json
node updates/watch/watch.mjs live watch current.json
node updates/watch/watch.mjs check watch
```

1. Use the [same input format](../since/README.md#use-your-own-files) for each complete list. Keep each question's ID stable. The tool compares only what you supply. It does not retrieve messages.
2. Repeat the last three commands when your list changes. The plan displays the exact changed task IDs and expected number of calls before loading any model. An unchanged or removal-only check works without the model. A changed list needs the [same local runtime and settings](../docs/RUN.md).
3. Open the highest numbered folder's `review/index.html`. Export changes as CSV and use **Save progress** to keep new decisions in JSON. Pass that JSON as the final argument to both `plan` and `live` next time. Use a separate download location. Saving in the browser does not change the watch folder.
4. For an existing changed-only delivery use `node updates/watch/watch.mjs merge watch current.json batch`. Replace `batch` with `-` when nothing needs inference. The command requires the exact planned subset and a later launch using the same recipe. **An old full run cannot serve as a changed batch** unless the entire list needs rereading.
5. To bring forward older work, start with the original full run and merge the matching first update. The first update can accept a [field decision file](../field/README.md) from that full run. The next can import progress from the original [two-list viewer](../since/README.md) for that exact pair. Later checks require the preceding watch ID. A fresh choice supersedes the earlier one. An unchanged task retains the last imported choice. Reordering messages alone is harmless.

The watch folder keeps the first delivery and each changed batch, with seven original files per launch, full lists and any imported choices. It contains message text. The viewer shows the last two lists. Earlier pages remain in their own numbered folders. Use this same software version and keep the entire folder together. The command verifies earlier files before adding a check and never overwrites an existing check. Verification cost grows with history. A check number is a sequence number, independent of the time on a source message.

`check` detects damaged or missing intermediate steps. Keep the printed latest ID separately and run `node updates/watch/watch.mjs check watch EXPECTED_ID` to notice a lost final step as well. A consistent local history cannot prove a real-world identity, a complete inbox or a payment.
