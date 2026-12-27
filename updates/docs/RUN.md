# Reproduce the update desk

[Walkthrough](REVIEW.md) · [Evaluation plan](../tests/PLAN.md) · [Results including misses](../tests/results.json) · [Hardware setup](../../docs/RUN.md)

## Verify the supplied run

Extract the ZIP. Run this from the repository root with Node and Python on your path. No packages, model, browser or network are needed for this step.

```sh
node updates/check.mjs
```

This runs the original desk checks, 12 Python tests of the update policy, 7 JavaScript checks, both delivery verifiers, the full scoring script, the historical example and a check of **318 recorded prompts** against their input and recipe. The count is 250 development calls, 64 follow-up calls and 4 readings of an earlier snapshot. The recorded answers are normalized and exclude private reasoning. An unparseable or length-capped response is stored as null with its stop code and usage.

With only a Python 3.11+ installation you can still run `python -B updates/verify.py`, `python -B updates/verify.py updates/challenge` and `python -B updates/tests/summary.py`. On Unix-like systems use `python3` where needed. The verifiers check file integrity and internal agreement with the declared source. A receipt cannot establish authorship, truth or entitlement.

## Replay the saved readings

Follow [section B of the Harness setup](../../docs/RUN.md#b-replay-with-the-real-harness-using-the-saved-labels) through installation of the pinned Harness dependencies and Python jsonschema. The example below uses no model weights. The specified output folder must be new.

```sh
node updates/run.mjs replay runs/review-01
python -B updates/verify.py runs/review-01
```

The replay starts with copies of `updates/demo/bulletins.json` and `trace.json`. The real Harness runs a fixed [operation](../skill/operations.json). The host authorizes three exact input paths and three new output paths. The [policy](../skill/bulletin.py) reconstructs the prompt hash and witnesses for each item. The [host](../delivery.mjs) checks the local file hashes, normalizes receipt paths to basenames and reopens each delivery. It deliberately tries three changes on scratch copies, including a changed role while the Harness is waiting for authorization. The [delivered controls](../demo/controls.json) preserve the observed results.

## Run Spark locally

Complete [section C of the setup](../../docs/RUN.md#c-run-spark-locally) for the runtime and model. Reuse a compatible cache. Before downloading the official **1,768,720,512-byte** weights for the first time, confirm available storage and get the computer owner's permission. The host does not fetch missing weights. It checks the local file against the [expected SHA-256](../../lib/shared.mjs). Our run reused the approved download from the official HF repository.

```powershell
$env:SPARK_MODEL = (Resolve-Path ../model/Spark-X2.6-1.7B-Q4_K_M.gguf).Path
$env:SPARK_DEVICE = 'Vulkan0'
node updates/run.mjs live updates/sample.json runs/my-live-01
python -B updates/verify.py runs/my-live-01
python -B updates/tests/score.py runs/my-live-01
```

Open `runs/my-live-01/updates.html`. Never reuse an existing output folder. You can set `SPARK_HARNESS` and `SPARK_PYTHON` to the expected Harness directory and Python executable. Scores depend on the supplied sample's answer key. A new device or runtime may produce different results.

For your own case, use **Prepare another note** in the offline page. Choose 2–6 self-contained statements. Give each target a stable ID and a specific focus. When possible split a long thread into dated, single-author messages and include the relevant qualifications. The task assumes a single supporting statement per item. Conflicting statements, pronouns and references to earlier replies may need manual resolution. Prefer the newest authoritative update. Check all original terms before acting.

This first editor downloads one note. For a batch, open the [offline list editor](../prepare/index.html). Choose **Start blank**, then **Add JSON files** to combine exported notes. Edit the tasks, check the planned calls and save the complete list. Follow the [three-step example](../prepare/README.md) or prepare a JSON array like [sample.json](../sample.json) with unique item IDs, up to 60 notes and 120 targets. Mark an uncertain writer `other`. A blank link denotes practice. The tool accepts public GitHub issue, pull request or comment links. A user-entered link does not verify the author's authority.

```sh
node updates/run.mjs live bulletin.json runs/my-update
python -B updates/verify.py runs/my-update
```

Use **Save choices** before closing the page. Only item IDs, review keys and next steps enter the saved JSON. Load it in a later run. Changed keys, unknown IDs and decisions that would replace a local choice are reported and skipped. Treat choice files as sensitive. They are not signed. Only import files you trust. CSV, input, audit and HTML contain source text. Keep private notes and generated files out of Git.

## Exact local setup

| Component | Recorded configuration |
|---|---|
| Host | Windows x64, 32 GB RAM, Node 26.13.1, pnpm 11.25.0, Python 3.13.17, jsonschema 4.26.0 |
| Hardware | NVIDIA RTX 5060 Ti 16 GB, Vulkan0, 99 requested GPU layers, default layout |
| Harness | [SparkACEHarness 241b2d5](https://github.com/XHToken/spark-ace-harness/tree/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6), LlamaRuntime and StructuredSkillExecutor, backend `f0a99aabf082d42a7eb5cb3a605e8909a60cb547` |
| Weights | [XHToken/Spark-X2.6-1.7B-GGUF, revision 547ea7e](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81), Q4_K_M |
| Selected recipe | `anchor`, low reasoning effort, seed 37, temperature 0, context 4096, 2250 max generated tokens, runtime limit 2304, f16 KV, acceleration off |
| Connection | The Node host connects to the loopback server started by the Harness. The local model never receives credentials, URLs, item IDs, role fields, date metadata or gold answers. |

## Score every response

[Development plan and examples](https://github.com/chenruixu728-wq/offer-or-ask/commit/7c04cdbe5186826a4104263bbdc56d83869630d0) → [choice of prompt](https://github.com/chenruixu728-wq/offer-or-ask/commit/2dce8a4fb119d0311e5485b792e8e2a5703450f1) → [frozen follow-up](https://github.com/chenruixu728-wq/offer-or-ask/commit/76582bcc8f06acf97827f2dfb131bc5d5ee34880).

An exact pair needs the correct effect and original sentence number in **both** orders. A line number of zero is reserved for a missing target. Held items include disagreements and malformed or truncated replies. Coverage counts items with an agreed result out of all items. The “Correct / covered” column scores only that subset. A mistaken open flag is an incorrect `open` classification left after checking the role and presence of a link.

| Run | First exact | Reversed exact | Both exact / all | Correct / covered | Held | False open / flagged | Elapsed |
|---|---:|---:|---:|---:|---:|---:|---:|
| direct | 17 | 18 | 15/25 | 15/15 | 10 | 0 / 0 | 205.669 s |
| compact | 6 | 6 | 3/25 | 3/8 | 17 | 5 / 2 | 4.968 s |
| focused | 6 | 6 | 6/25 | 6/25 | 0 | 0 / 0 | 5.012 s |
| extended | 21 | 22 | 21/25 | 21/21 | 4 | 0 / 0 | 243.548 s |
| **anchor** | **22** | **23** | **21/25** | **21/21** | **4** | **0 / 0** | **145.996 s** |
| anchor · fresh | 25 | 25 | 24/32 | 24/26 | 6 | 0 / 0 | 208.090 s |

All development trials use the same inputs, weights, backend, device, temperature and seed. Settings that **change** are recorded in [infer.mjs](../infer.mjs) and [the trial files](../evidence). Direct uses a 950-token cap. Compact and focused try different instructions, no reasoning and a 16-token grammar-constrained answer. Extended uses the direct prompt and a 2250-token cap. Anchor keeps the larger cap and asks Spark to distinguish similar target names. Only compare the effect of instruction wording between trials with identical decoding conditions. Elapsed time runs from startup to the final response, excluding download, the initial weight checksum, rendering and file tests. Each timing is one observation. The predefined tiebreak selected anchor over extended by recorded time after equal exact-pair and false-flag counts.

| Group | Targets | Token overlap and keywords | Spark exact pairs | Held |
|---|---:|---:|---:|---:|
| Four linked notes, development | 13 | 12 | 11 | 2 |
| Three invented notes, development | 12 | 12 | 10 | 2 |
| Two linked notes, fresh | 6 | 3 | 6 | 0 |
| Six invented notes, fresh | 26 | 8 | 18 | 6 |

The [fixed comparator](../tests/compare.py) uses the same focus and statements. It does better on development examples and struggles with the more indirect language in the second set. Returning one shared status per note could get at most 10/25 and 11/32 statuses right even with the best possible choice and no citation requirement.

- Development exceptions are U08, U13, T04 and T12. All four required review. U13 is a real request for approval that one pass misread as an offer.
- The [additional cases](../tests/FRESH.md) had six held items (H09, H12, H20, H23, H29 and H32) and two wrong agreements (H14 and H19). H14 cites a different deliverable. H19 misses an invitation. The first pass alone got one more item right on each set. The second pass makes some uncertainty visible at the cost of extra calls and missed answers.
- Only three development targets and two fresh targets reached the linked source-check queue. The two fresh targets refer to the **same** leaderboard task. No new payouts are inferred. No independent user study was performed.

## Optional browser checks

The [integration test](../tests/browser.cjs) ran in an offline Chrome context via Playwright Core 1.66.1. It checks all 25 citations in both orders, 120 responsive cases, a filtered CSV, save and restore, invalid imports, a stale decision and a JSON input round trip. With Chrome already installed, use an isolated test package folder.

```powershell
npm install --prefix runs/browser-deps --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
$env:NODE_PATH = (Resolve-Path runs/browser-deps/node_modules).Path
node updates/tests/browser.cjs
```

The [video](one-reply.mp4) combines recorded measurements with scripted browser actions on the delivered HTML, including a real filtered CSV download. It uses captions and silent cuts for readability. The original walkthrough and trace still describe the first desk's separate experiment.
