# What counts as success

Defined before the first model run on 26 December 2026 UTC.

**Question.** Is the amount in a short work note a fee for acceptance (F), a competitive cash prize (P), non-cash value (C), a price suggested or requested by an applicant (A), or no fixed offer for this item (N)? A fee can be conditional. The question is what the note says, independent of whether the reader is eligible or the item remains available.

**Inputs.** R01–R12 are original English and Chinese paraphrases of selected public messages, linked at the row level. These are dated notes on individual messages. They do not assert the current position of a whole thread. T01–T20 are original paired controls, four per class. T01–T05 all use $100. T06–T10 all use 100 yuan. Fixture roles are neutral. No names, IDs, roles, links, gate flags or expected labels go to the model. This small curated set measures behaviour here only.

**Before running.** Freeze the notes and expected labels in Git. Do not change cases to improve the score. Run all 32 with identical parameters and report exact agreement on each split, confusion counts and individual misses. Compare with a naive price detector (any number adjacent to a currency marker means fee) on fee precision and recall. Log wall times. Retain a first run even when a second prompt helps. These are development examples with author-specified expectations, not an independent blind benchmark.

**Pass conditions.**
1. Keep all 32 source IDs, raw predictions, link targets and decision reasons on re-open. No hidden omissions or duplicate IDs.
2. Aim for at least 16/20 semantic matches on the controls and at least 9/12 on the public notes. Report misses even if the targets are met.
3. No price mentioned in a note counts as income. The application never creates a paid state. Force a review for untrusted sources, machine mismatch, closed, already claimed, contested or unclear terms. Verify the route even with a deliberately wrong model result.
4. A working run must show the local inference trace, a real Harness skill receipt and a validated export. Deliberately feed an empty export and a changed input through the same checks and show rejection. No platform writes, downloads, or payment actions occur in the review command.

