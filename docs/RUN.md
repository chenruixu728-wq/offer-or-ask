# Replaying and rerunning Offer or Ask?

All commands below start in the extracted project root. The sample and program are small. No model or external service is required to inspect or verify the delivery.

## A. Verify the delivered files locally

Python 3.11+ with the standard library is enough for these checks.

```powershell
python -B tests/test_policy.py
python -B tests/test_first_delivery.py
python -B tests/verify.py
```

Expect 17 tests and eight verified file digests. The checker re-opens the CSV, compares every field, parses the HTML payload, recomputes the policy, checks ID and note alignment and re-scores the recorded runs. The upstream Python executor and tabular module are checked when the Harness runs. Their hashes are listed in the receipt. No upstream code needs to be downloaded for this independent check.

Open `demo/walkthrough.html` and `demo/review.html` in a browser. These are self-contained files. To use a different example in the walkthrough, select a row at the top. The link to the desk preserves the selected ID.

## B. Replay with the real Harness, using the saved labels

Tested on Windows x64, Node 26.13.1, pnpm 11.25.0, Python 3.13.17 and jsonschema 4.26.0. Use a fresh project directory and keep the pinned Harness in a sibling directory. The commands below fetch public software dependencies. They do not fetch any model weights.

```powershell
git clone https://github.com/XHToken/spark-ace-harness.git ../harness
git -C ../harness checkout --detach 241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6
Push-Location ../harness
pnpm install --frozen-lockfile --ignore-scripts
Pop-Location
python -m venv .venv
$env:SPARK_PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
& $env:SPARK_PYTHON -m pip install jsonschema==4.26.0
node replay.mjs runs/replay
python -B tests/verify.py runs/replay
```

You can set `SPARK_HARNESS` to an existing checkout. Use the pinned revision. The metadata records this expected pin. If using a Git checkout, verify it with `git -C ../harness rev-parse HEAD`. The captured run used a GitHub source archive for this revision.

The host calls [StructuredSkillExecutor](https://github.com/XHToken/spark-ace-harness/blob/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6/packages/core/src/skills/structured-executor.js). The [contract](../skill/operations.json) permits three inputs and three output names, and the host enforces the allowed paths. The Python stage writes HTML, CSV and JSON. The Harness [delivery check](https://github.com/XHToken/spark-ace-harness/blob/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6/packages/core/src/policy/delivery-check.js) runs on the CSV. Negative controls use a disposable copy, including a change to a role field **between** preparation and execution. The latter must create zero output files.

Replays use a **fresh** output directory every time. Choose another name if the directory already exists. The `runs/` tree, containing the inputs, outputs and local runtime directory, is ignored by Git. Use trusted source code only. The workflow makes no tool calls based on instructions in the notes.

## C. Run Spark locally

The tested machine had 32 GB of system RAM and an NVIDIA RTX 5060 Ti with 16 GB of video memory. The official Windows x64 runtime identified this card as `Vulkan0`. The checked binary comes from the [Harness runtime release](https://github.com/XHToken/spark-ace-harness/releases/tag/runtime-v1). Its SHA-256 is `ffee0456cdedf496a567ec07362069dc31032588b11d207207915b26d38159cf`. The runtime backend commit was `f0a99aabf082d42a7eb5cb3a605e8909a60cb547`.

```powershell
Push-Location ../harness
node scripts/fetch-local-model.mjs
./resources/local-model/runtime/win32-x64/llama-server.exe --list-devices
Pop-Location
```

The script above fetches the inference runtime. For the model, check your cache first. The official **Spark-X2.6-1.7B-Q4_K_M.gguf** is **1,768,720,512 bytes** (1.77 GB, 1.65 GiB). Check available storage and obtain the computer owner's approval before a first download. Use the [pinned Hugging Face revision](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81). The test used a first download from that repository with permission. The host verifies the SHA-256 before model startup.

```text
7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7
```

If you keep the file in a different directory, change the path below. Select the device actually reported on your machine. Other platforms and devices have not been tested by this project.

```powershell
$env:SPARK_MODEL = (Resolve-Path ../model/Spark-X2.6-1.7B-Q4_K_M.gguf).Path
$env:SPARK_DEVICE = 'Vulkan0'
node run-live.mjs sample/notes.json runs/fresh
node render.mjs runs/fresh --test
python -B tests/verify.py runs/fresh
```

Inspect `runs/fresh/trace.json`, `review.html`, `receipt.json` and `rejections.json`. The live command starts the Harness **LlamaRuntime** on a random loopback port, classifies the notes serially and stops the runtime in a finally block. The host sends only the note text and classifier instruction. Individual completion tokens, private server keys, personal paths and model reasoning are not logged. Final outputs are normalized to the category name, with a null marker for any unusable answer. The trial labelled `native` uses low reasoning effort, seed 37, temperature 0, a 4,096-token context and 950 output tokens per call. There is no cloud fallback.

The printed end-to-end model time starts immediately before the runtime starts and stops after the final response. It excludes file download, initial GGUF checksum, rendering and the negative tests. First request latency includes warm-up. The captured run was 78,541 ms with 3,782 ms startup and a 20,479 ms first request. Median request time over all 32 notes was 1,250.5 ms. Hardware, drivers, sampling and runtime revisions may change both timings and outputs.

For another list, copy the [example structure](../sample/notes.json) into a private JSON file (1–250 records). Each entry needs a unique short ID, a name, the note, a public GitHub URL or empty string, a manually verified author role and a gate. Choose `unknown` whenever the role is unclear. Available values are checked in [shared.mjs](../lib/shared.mjs). A role in a single note cannot establish authority for an entire thread. The demo and scoring scripts are specific to the published sample.

## Check your own delivery

When passing a first-desk folder to `tests/verify.py`, keep the notes, trace and page template beside the outputs. Include the receipt and the two controls generated by `node render.mjs RUN_DIR --test`. Pass a fresh directory to the live command each time. Rendering writes new files and will stop if a file already exists.

The verifier checks the local copy, reads the CSV in order, compares every field against a fresh policy decision and checks the HTML payload and audit ledger. It prints the IDs in **Check terms**. The score table appears only for the bundled example. There is no reference key for a new delivery.

Suppose a project raised a price from $10 to $50 and another project offered 200 NIS. One policy could flag just the first row and another just the second. The total stays at one. Check the ID and the source sentence. The first desk now keeps both dollar amounts but asks for clarification, and recognizes NIS, ILS and the shekel sign. A bid for that same 200 NIS still needs confirmation by the payer. See the [regression tests](../tests/test_first_delivery.py).

The price reader highlights common currency forms. It does no conversion or arithmetic. Only a single price with a supporting role, source and prediction can pass to a terms check. The reader expects a decimal point and optional groups of three digits separated by commas. Parentheses, abbreviated figures, ranges, stale offers and unfamiliar currencies can still require manual interpretation. A consistent file set cannot prove authorship, availability or payment. Keep your private runs off public repositories.

## D. Inspect the experiment history

[Plan](../tests/PLAN.md) · [Development labels](../tests/expected.json) · [Extra cases](../tests/EXTRA.md) · [Results](../tests/results.json)

| Run file in `evidence/` | What changed | Field /12 | Controls /20 |
|---|---|---:|---:|
| first | One letter, constrained generation | 9 | 12 |
| named | Chinese label names | 6 | 15 |
| questions | Four yes/no questions | 7 | 11 |
| semantic | Low effort plus a grammar, no accepted final labels | 0 | 0 |
| words | English category names, thinking disabled | 9 | 15 |
| dialog | Added example dialogue | 9 | 13 |
| free | Removed the grammar, allowed low effort | 11 | 15 |
| speaker | Longer English instructions about the writer | 11 | 14 |
| native | Chinese instructions with English label names | 10 | 16 |
| repeat | Independent live rerun of native | 10 | 16 |

The selected configuration was frozen at `09ecc38`. The additional 15 cases were committed at `150704a` and used once. They had 12 matches, two capped outputs and one wrong category. The model missed a fee in this set. Each history file contains its parameters and normalized decisions. Only the last configuration is in the current live path.

Currency extraction recognizes common markers plus a few written amounts. It is a deliberately simple comparison. Neither the pattern nor the classifier determines current eligibility. The role and gate fields are trusted reviewer inputs. The page shows a snapshot and cannot tell whether a promise was fulfilled. Reopen the source before acting.
