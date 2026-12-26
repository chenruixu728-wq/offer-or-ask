# Which job is still open?

[Watch the 56-second English demo](https://raw.githubusercontent.com/chenruixu728-wq/offer-or-ask/main/updates/docs/one-reply.mp4) · [Download the ZIP](https://github.com/chenruixu728-wq/offer-or-ask/archive/refs/heads/main.zip) · [Run and score it](RUN.md) · [中文](../../README.zh-CN.md)

A freelancer sees a maintainer ask contributors to collect ¥10 and invite new work **in the same reply**. Reading the price correctly still leaves a practical question. Does it apply to the platform I can work on?

## Follow the [video](one-reply.mp4)

| Time | What to check |
| --- | --- |
| 0:00 | Which authors can claim the fee? Compare the two highlighted lines. |
| 0:17 | Read `open 2` and `open 1` in the [saved trace](../demo/trace.json). Both refer to the original line 2. |
| 0:28 | Inspect the three [file records](../demo/receipt.json) and the three-row export. |
| 0:36 | Load the earlier decisions and see why U05 loses its previous choice. |
| 0:43 | Inspect the two errors in the 32-item evaluation. |

The video pairs synthetic English narration from OpenAI Sound with [English captions](one-reply.en.vtt). It shows the English readings of the Chinese inputs and a close-up of three columns from the downloaded CSV. The offline app keeps the original text, and the run records are unchanged.

## Try it in 45 seconds

Extract the ZIP and open **`updates/demo/updates.html`**. No account or model is needed. The page contains real saved results. GitHub's file viewer shows the source code.

1. U01 is Douyin. Select **Kuaishou collections** next to it. Watch the highlighted sentence move from line 1 to line 2. The ¥10 in line 1 was for an existing author.
2. Select **Reverse order**. In the new order line 1 is the same sentence as the original line 2. Choose **Check source**, filter to **Recheck source**, and download **CSV · 3**. U02 retains that choice next to the sentence.
3. Select **Try two older decisions**. The dated example keeps one decision and skips the one for U05. You can make a new choice for U05. No one is contacted.

![One public note yields four distinct item-level readings, with two invitations on line 2](01-compare.png)

## 1. What went into Spark

The two lines below paraphrase a [public maintainer reply from December 11](https://github.com/hanliang97/MatrixMedia/issues/84#issuecomment-7609947999). The [input](../sample.json) names its source and writer's role. For each item the host sends only a fixed instruction, one target and the numbered lines to the local model. English reading aids were added to the viewer. The original Chinese is what the model received.

![Chinese input and English reading aid for U02](input.png)

## 2. What came back

The [recorded Spark responses](../demo/trace.json) say `open 2` and `open 1`. The second pass reverses the two lines. In the original order both refer to line 2. The policy can now show the actual sentence, without asking the model to repeat it. A matching answer is a reason to inspect the source. It cannot reserve a job.

![Two recorded local readings, with tokens and timings](model.png)

## 3. What the Harness delivered

The host starts the local model with **LlamaRuntime**. It also asks **StructuredSkillExecutor** to run a [declared file operation](../skill/operations.json). The [receipt](../demo/receipt.json) records every authorized path by basename, the executor inputs and the three outputs. The Harness delivery check accepts the [CSV](../demo/queue.csv). A second check reopens the HTML, table and [audit](../demo/audit.json) and reconciles every item with the input and trace.

![Actual receipt digest prefixes for the HTML, CSV and audit JSON](files.png)

## 4. What changes a decision

The [December 11 reply](https://github.com/hanliang97/MatrixMedia/issues/92#issuecomment-7609947355) still required logs for Toutiao. By [December 13](https://github.com/hanliang97/MatrixMedia/issues/92#issuecomment-7667967008), #99 had merged. Neither message establishes an actual payment. We reconstructed the earlier two-item snapshot and ran Spark locally with the selected recipe. U05 went from `wait` to `taken`.

The [sample choices](../history/choices.json) are illustrative. The [earlier readings](../history/trace.json) came from a separate real run. A stable ID alone cannot recover a choice. A change in the note, source, date, role, item, normalized answers, prompt, generation options, Harness or model pin changes the review key. U01 still matches. U05 needs a new decision. Importing a file will also preserve a different choice you already made in this tab.

![The example keeps U01 and skips U05, showing the earlier and later reply together](03-change.png)

## 5. What fails

**Try U13.** A contributor wants approval for $100. The first read returned `open 1`. The reverse read returned `wait 2`, referring to that same sentence. The interface displays both, highlights neither and asks for a human decision. Even a unanimous `open` from an unverified writer cannot enter the source-check list.

![The same sentence generated incompatible readings](04-held.png)

**Check the delivered files.** The host deliberately changed an input inside a disposable approval callback. The Harness stopped before writing any outputs. An empty CSV failed its format check. Changing one row ID to another plausible ID survived the format check and failed the field comparison. [Control results](../demo/controls.json)

![The three negative tests and the output of the independent file checker](verified.png)

## 6. Where the model added value

Simple overlap and bilingual patterns scored **24/25** on the initial set. Spark had **21/25** exact pairs. On another 32 items fixed after choosing the recipe, the same rules scored **11/32** and Spark had **24/32** exact pairs. Reversal asks a more conservative question. It held six fresh items for manual review and still left two wrong answers. The first pass alone got 25/32.

![Both comparisons, including all held items in the denominators](scores.png)

Open **`updates/challenge/updates.html`** to inspect those errors. H14 confuses French captions with French audio description. H19 overlooks an invitation to quote for desktop design. Both are invented test cases, marked for practice. The [score sheet](../tests/results.json) includes each item's expected and observed results.

These small, curated notes contain repeated and correlated targets. The same AI assistant wrote the notes and expected labels. This is a check on a concrete workflow, with no independent evaluation of market accuracy. The [run guide](RUN.md) includes all five configurations, scope, provenance, commands and timings.

## 7. Try a different reply

Choose **Prepare another note**. The editor copies the selected note or starts blank. The author defaults to uncertain. Set the UTC date, check the role, keep stable item IDs and download your input. Start a new local run from the project root using the [setup instructions](RUN.md#run-spark-locally). No browser action starts a model or uploads text.

![The local JSON input editor with no verified author assumed](06-input.png)

The [original desk](../../docs/DEMO.md) asks who offered the money. This follow-up asks which part of the offer still concerns you. Both are part of one submission by [chenruixu728-wq](https://github.com/chenruixu728-wq). The participant set the goal and authorized participation and publication. OpenAI Codex prepared the code, examples, testing, analysis and scripted demonstration. Local Spark supplied the recorded readings.
