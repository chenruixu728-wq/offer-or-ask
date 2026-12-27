# Offer or Ask?

**Someone asked how a bounty would be paid. Who made the offer?** Local Spark read the new comment twice and marked it open. Check the author. Another applicant asked a question. The publisher made no offer in that message.

[Check the payment question](https://chenruixu728-wq.github.io/offer-or-ask/watch.html#P13) · [Choose eight sources](https://chenruixu728-wq.github.io/offer-or-ask/field.html) · [Play the 56-second demo](https://chenruixu728-wq.github.io/offer-or-ask/) · [Read the illustrated walkthrough](updates/docs/REVIEW.md) · [Download the ZIP](https://github.com/chenruixu728-wq/offer-or-ask/archive/refs/heads/main.zip)

## Start with your own messages

[Prepare a list](https://chenruixu728-wq.github.io/offer-or-ask/prepare.html) or open [the editor](updates/prepare/index.html) from the ZIP. Add a message, give each question an ID and see which tasks need another reading before launching the model. Save the full list as `current.json`. No manual JSON editing is required.

[Try the library example](https://chenruixu728-wq.github.io/offer-or-ask/prepare.html#library). A volunteer asks about the cover. The organizer later assigns it. The three downloads took 6, 2 and 0 local calls. Inspect the mistaken first reading, the writer check and the [offline replay](updates/prepare/README.md).

## Keep checking the same list

Open [the four-check example](updates/watch/index.html) from the extracted ZIP. Compare P13 with [a returning task](https://chenruixu728-wq.github.io/offer-or-ask/watch.html#P32). One publisher reply asks for contributor credit. A volunteer's own reply does not confirm a job. Try **Unconfirmed**, record a correction and export. The CSV keeps the earlier decision separate from the new one and identifies each original Harness delivery.

Check 3 needed no model calls. Check 4 reused 19 tasks and needed 8 new calls. A separate 46-call refresh produced the same 23 paired results, including five wrong agreements. Twelve matched the status and line in the internal key and six were held. [See the plan, timings and commands for your own list](updates/watch/README.md).

## Who replied since the last check?

[An organizer filled the team](https://chenruixu728-wq.github.io/offer-or-ask/since.html#V01). [A volunteer expressed interest](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P33). [An applicant followed up](https://chenruixu728-wq.github.io/offer-or-ask/since.html#P13). Compare each pair of messages, inspect the two local readings and save your own decision. The example uses public GitHub paraphrases and supplied speaker labels. It never accesses an inbox.

With a previous run on file, the update took 24 new calls instead of 44. It reproduced all 22 full-run results, including the four wrong agreements. Only 13 were exact and five were held. [Inspect the plan and all three launches](updates/since/README.md) or open [the comparison](updates/since/index.html) from the ZIP.

## How much can you catch in eight sources?

**Try the field test.** Open [the offline review](updates/field/index.html) from the extracted ZIP. Inspect possible false invitations, make a decision, then reveal the key. The CSV keeps your choice separate from both model replies. Save your progress and reopen it on another device.

On 40 checks from 24 rewritten public notices, 23 pairs were exact, 10 were held and 7 agreed incorrectly. With eight links to inspect, the priority order surfaced all ten held items and missed all seven wrong pairs. Newest first surfaced five held items and one wrong pair. [See the 80 recorded readings, fixed plan and limitations](updates/field/README.md).

## Earlier tests and examples

A maintainer offers ¥10 to the author of a merged feature, then invites new work on other platforms in the same reply. **Which job can I still apply for?**

**[Judge a decision yourself](https://chenruixu728-wq.github.io/offer-or-ask/second-look.html)** · In the ZIP, open [updates/review/index.html](updates/review/index.html). Read the morning tour notice before revealing either answer. Switch to **Evening shift**. A wrong answer in one shift passes the extra check. Another gets flagged. Both still need a human decision.

In a separate exercise the model agreed with itself on 37 of 48 items. Five pairs were wrong. A separate check flagged four of those five and zero correct pairs. It raised the manual queue from 11 to 15. [Read the plan, inspect the missed case and replay the results](updates/review/README.md). The 48 targets share 12 notes and the labels are internal.

**Try the update desk.** Extract the ZIP and open `updates/demo/updates.html` offline. Switch from Douyin to Kuaishou and watch the highlighted sentence change. Then select **Try two older decisions**. A reply that changed from “waiting for logs” to “merged” retires a saved choice. The other choice survives.

![One reply, four work items, only two invitations in the dated message](updates/docs/01-compare.png)

Local Spark reads each item twice with the statements in opposite order. The Harness runs a declared skill, records file hashes and checks the export. The interface holds incomplete or conflicting answers and lets you save decisions, reload them against a later report and prepare a new input. It never sends a message, reserves work or confirms a payment.

**Check the evidence** with `node updates/check.mjs` from the root. Node and Python suffice. A simple rules baseline beat Spark 24 to 21 on 25 development targets. On 32 new targets, Spark identified the correct status and sentence in both orders on 24, versus 11 exact matches for the baseline. Six were held and two matching reads were wrong. [Inspect every miss and reproduce the local run](updates/docs/RUN.md).

## First desk · Who offered the money?

**A $100 quote, a $100 prize and a $100 fee can look identical in a search result. Who actually offered the money?**

[Five screenshots](docs/DEMO.md) · [Download the project](https://github.com/chenruixu728-wq/offer-or-ask/archive/refs/heads/main.zip) · [Reproduce the run](docs/RUN.md)

A local review desk for a freelancer looking at public work offers. It keeps each note next to the speaker's role, an original source link, the local model's interpretation and the next thing to verify. The reviewer can keep a shortlist and export a filtered CSV. Nothing gets posted or claimed by this tool.

![The review desk flags an applicant's requested amount even though Spark predicted a fee](docs/04-desk.png)

## Try it in one minute

1. Download and extract the ZIP. Open **[demo/walkthrough.html](demo/walkthrough.html)** in a browser. It works offline. The four panels replay recorded evidence. GitHub's code view shows HTML source.
2. Follow R01 to the desk. Spark called a $100 request a fee. The author was the applicant, so the separate rule asks for confirmation. The [original request](https://github.com/firecrawl/firecrawl/issues/6660) asks a maintainer to approve a price.
3. In **[demo/review.html](demo/review.html)** search for `100`. Compare R01 with R02, a single-winner competition, and R12, a first-valid-report offer. Follow a source link to recheck the latest terms when online.
4. Filter by **On hold**. Select a personal next step for R04 and export. Four records should appear, including your decision. The choice stays in the open tab until you export. Switch to **Test cases** and search for `$100` to see five deliberately different meanings.

**Using your own first-desk notes?** Run `python -B tests/verify.py runs/fresh` after the [live run and delivery checks](docs/RUN.md#check-your-own-delivery). The verifier checks the exact files in that folder and prints the IDs to review. One job changing from $10 to $50 now goes to **Confirm**. A 200 NIS offer and a 200 NIS bid lead to different next steps.

## What the local agent actually did

- A Node host starts the pinned **SparkACEHarness LlamaRuntime** on loopback. The **Spark-X2.6-1.7B Q4_K_M** model sees the note only. It predicts a conditional fee, competition, service credits, applicant proposal or no fixed offer. Unparseable or truncated responses remain visible.
- The host calls the Harness **StructuredSkillExecutor** with a [fixed operation contract](skill/operations.json). The Harness requests access to three inputs, checks the prepared snapshot, runs our [Python review policy](skill/review.py) and returns [file hashes](demo/receipt.json). The host accepts only the declared paths. The Harness delivery check inspects the CSV. Our independent checks reopen the files and verify their contents.
- The reviewer supplies the speaker's role and access constraints. They can override a model's apparent fee. A closed listing, missing equipment, another contributor's award and work still under review lead to different actions. Even a plausible offer requires a person to verify it. There is no paid state.

## What happened on this machine

| Measurement | Observed |
|---|---:|
| Five-class agreement on linked, paraphrased notes | 10 / 12 |
| Agreement on paired bilingual controls | 16 / 20 |
| Same labels on a second live run | 32 / 32 |
| Additional cases written after selecting the prompt | 12 / 15 |
| First run with the selected prompt, model startup through final response | 78.541 s |
| Second run with the same settings | 79.220 s |

On the 32 development examples, a simple currency detector flagged 30 fees. Nine matched the key. Spark flagged 13, including the same nine matches. The model's four false positives included two applicants quoting their own prices. On the additional 15 cases Spark found only two of three fee examples. Treat all results as a review aid.

The [evaluation plan](tests/PLAN.md) and [expectations](tests/expected.json) preceded inference. We tried eight configurations on the development set and kept every trial, including one with no valid labels. The selected run met both targets. The 15 extra examples were frozen before the follow-up run. These small, curated examples are not representative of the entire web. See [all scores, misses and timings](tests/results.json) and the [run guide](docs/RUN.md).

## Evidence and privacy

The original fee examples use paraphrases of public messages collected on December 26, 2026 UTC. Each describes a message at a point in time. Open the linked thread to see subsequent updates. R11 is the participant's own open-source submission. The fee tests use synthetic cases. Later exercises identify their own sources and labels. There are no private client records, credentials or model weights in this project. HTML and CSV contain input text in full. Keep private runs out of public repositories.

**HER Hack-Astron #10, open track.** [chenruixu728-wq](https://github.com/chenruixu728-wq) set the practical objective of finding paid work and authorized the project, local model download and submission. OpenAI Codex researched the public examples, wrote the code, prepared the evaluation and demo, ran the local tests and drafted the documentation. Spark performed the recorded classification step. No external model API was used by the runtime. No manual labelling or testing by the account holder is claimed.

The demo uses synthetic English narration from OpenAI Sound. [English captions](updates/docs/one-reply.en.vtt) are available separately.

The [Harness](https://github.com/XHToken/spark-ace-harness/tree/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6) and [model](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81) are separately distributed under their upstream terms. This repository links to the sources and includes our own data, code, screenshots and measurements.
