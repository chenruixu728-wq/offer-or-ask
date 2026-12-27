# Eight tabs before lunch

If I can check just eight original sources, how many incomplete or incorrect readings
would I see? Compare a queue informed by Spark with opening the newest messages first.
Eight is a fixed example budget, one third of this collection. It is not a measured time saving.

## Set before the run

- Use the first complete local run on notices.json. Use the same Spark Q4_K_M,
  harness, anchor instruction, decoding settings and forward/reversed readings as
  the earlier challenge. No retries to improve answers. Each request sees a focus
  and numbered statements only. It does not receive the URL, date, role, key or order.
- 24 different public GitHub links, sampled for variety. Eight invitations, eight
  questions from other people and eight notices about past selections or closures.
  Short English rewrites from the linked material, prepared and labelled with AI
  assistance. A date is the source timestamp used when collecting the example.
  These are historical reading exercises. Roles are judgements about the text,
  not verification of authority or present availability. No independent annotator.
- 32 checks refer to something in the notice. Another eight deliberately ask about
  a different topic from the collection. A mention must describe the requested item.
  Explicit invitations are open, assignments, merges and closures are taken,
  unresolved requests and inquiries are wait, missing topics are absent with line zero.
  The key gives a single best original statement. No credit for a correct status alone.
- The existing overlap function in ../tests/compare.py is the keyword comparator.
  Report exact pairs for this comparator, each reading and both readings agreeing,
  split by mentioned and missing items. Count incomplete, invalid or conflicting
  pairs as non-exact, withhold the label, and count incorrect agreements separately.
  Count agreed open labels on non-open checks and how many have a publisher and link.
  Report local startup and elapsed time, including both passes, separately from review.

## Reading order

Group by the exact source link, keeping different comment anchors separate.
Unlinked practice bulletins each use a separate slot. Open the most urgent sources first
by the following order. The first applicable category across all checks on a link wins.

1. An agreed answer conflicts with the existing second check in ../review/conflicts.mjs.
2. The two readings failed to agree or did not both finish with a valid reply.
3. An agreed invitation has no publisher attribution or link.
4. An agreed invitation has both.
5. Everything else.

Sort ties by newest source timestamp, then input order. The comparison order uses
only those tie breakers. Both orders include all checks on each selected source.
Priority is a request to inspect, never a correction. Compute both orders without
the key using priority.mjs. At eight sources and at all 24, report the number of
non-exact items surfaced (primary), with counts of held items, incorrect agreements,
exact items inspected and links with at least one non-exact item. Report exact totals
even if the new order loses. No claim of performance on a new population, human
correction rate, earnings, or time saved.

## Audit boundary

before.json records the base revision, local UTC time and file hashes. This is a local
commit made before inference, published with the results. It is not independent
preregistration. The source locators are for optional comparison by a reader.
The local replay never fetches a notice or contacts a publisher.
