# Follow R01 from a search result to a review decision

[Open the project](../README.md) · [Reproduce the run](RUN.md)

## 1. Inspect the source

The [person asking to do this work](https://github.com/firecrawl/firecrawl/issues/6660) proposes $100 and asks whether a maintainer will approve the amount. R01 paraphrases that request in Chinese. Check the thread for subsequent decisions. The issuer and access fields were recorded separately.

![Input and the separate source role](01-source.png)

## 2. Read the local prediction

SparkACEHarness launched its Windows Vulkan runtime with the official 1.7B GGUF. The host sent the text alone. Spark returned `fee` on both attempts. This is a real mistake in the recorded run. The first request also took considerably longer than subsequent requests. [Model trace](../evidence/native.json)

![R01 local model response and runtime versions](02-spark.png)

## 3. Check the handoff

The Harness validates and snapshots three inputs. Our structured operation combines the prediction with the applicant role. That role blocks a fee interpretation from reaching the terms-check queue. The [receipt](../demo/receipt.json) identifies the files and the [negative tests](../demo/rejections.json) show what was rejected.

![Structured execution, rejection tests and file digests](03-harness.png)

## 4. Open the actual artifact

The reviewer can see the conflicting signals, inspect the source, and decide what to follow up. Export keeps that decision separate from the original note and prediction. [Review board](../demo/review.html) · [CSV](../demo/queue.csv) · [Audit](../demo/audit.json)

![Offline review board for R01](04-desk.png)

## 5. Verify the claims

After reopening all three artifacts, the checker matched all 32 entries. On the 32 development examples, there were 21 false fee calls from currency detection and four from the selected model configuration. Each set of labels was scored before the review policy. R01 is one of the four false positives. [Full scores](../tests/results.json)

![Fee counts, separate metrics and the R01 error](05-check.png)

Screenshots 1–3 and 5 come from the [offline evidence viewer](../demo/walkthrough.html) built from the saved run and receipt. Screenshot 4 is the actual review board. All are captured with browser networking disabled.
