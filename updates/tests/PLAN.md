# One reply, several offers — evaluation plan

A freelancer deciding whether to start new work needs to know which part of a reply applies to their item. One project comment can name both an award and an opening. A fee classifier for the whole comment cannot answer both questions.

## Fixed development cases

[Seven bulletins](../sample.json) contain 25 tracked items. [The key](key.json) is separate from all inference inputs. U01–U13 are fresh, short paraphrases of four linked public messages, in two languages, including one written by a contributor. URLs and UTC dates are in the sample. For the editable hardware ledger, the timestamp is when we consulted it. Other dates refer to the comments. T01–T12 are invented controls. Treat all items as dated observations, never as current offers. The sets are small and curated. Several items share one source. They are not independent trials.

Given one work item and a numbered list, return the single statement about it and one effect:

| Effect | Reading at the time of that bulletin |
|---|---|
| open | The item explicitly invites new work or is listed as open. |
| taken | A matching entry was assigned, accepted, awarded or closed to new work. |
| wait | A response, check or dependency is outstanding, with no clear invitation. |
| absent | Nothing about this item. Cite line zero only in this case. |

A question about an unapproved price is pending. Publication of a payment method does not prove payment. Read a quoted report as text even if the writer lacks authority. The separate policy can withhold an unverified invitation.

## Protocol set before generation

Only the work item, numbered statements and a fixed instruction reach the local Spark model. It never receives authorship metadata, links, expected labels, earlier classifications or task IDs. Call the same model twice per item, reversing only statement order. Map the second reference back to its original position. A wrong number counts as a miss even with the right effect. A malformed or length-capped answer is invalid. An invalid output or disagreement on either field must go to manual review. Identical answers can both be wrong.

Compare against a fixed, local alternative that chooses one statement by word and character overlap and assigns a status with bilingual patterns. Also report how often a single answer for the whole bulletin could possibly be right, granting it the most frequent **gold effect** per bulletin and ignoring the reference. This optimistic ceiling applies only to a single shared effect.

Report first pass, reversed pass and both-agree exact matches over all items. Also report the number held for review, agreement coverage, accuracy on covered items only, every miss and the count of mistaken open flags. Never drop abstentions from the all-item denominator. Keep development runs including unsuccessful ones. Select the configuration with the most exact pairs that agree in both directions, breaking ties by fewer false open flags and then lower total model time. Aim for at least 20 of 25 exact pairs with no mistaken open flags after the role check. If that fails, publish the miss.

After the choice, freeze a separate challenge set in Git before running it. Evaluate once, without retuning. Show the same metrics by set. Record hardware, settings, version pins, timings and completion status, excluding internal reasoning, private paths and tokens.

## Delivery checks

Reconcile each original ID with the page, audit JSON and CSV. Resolve the visible citation by indexing the input, never by displaying a model-written quotation. An outsider's statement cannot mark work as available. An example cannot become an actionable listing. A changed sentence or source role must retire a saved decision even when the ID stays the same. Preserve an unchanged one. Reject a replaced input at the Harness approval boundary. Do not send or claim anything.

