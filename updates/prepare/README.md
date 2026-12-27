# Prepare and update a list

[Open the editor](https://chenruixu728-wq.github.io/offer-or-ask/prepare.html) · [Try a publisher reply](https://chenruixu728-wq.github.io/offer-or-ask/prepare.html#library) · [Inspect the three downloads](practice/fixtures.json)

Open [index.html](index.html) in a current browser. It works from a local folder, with no installation. All edits stay in memory. The page reads only the files you choose. It includes no upload, analytics, model or message service.

## Check the four changed tasks

1. Select **Bounty example**. The list has 23 tasks. Open **P13**. Compare the applicant's old follow-up to a new question from another participant. The supplied speaker label for each is **Another person or unsure**.
2. **Remove message** and confirm. There are 22 tasks left, 19 unchanged and 3 to read. The preview drops from 8 calls to 6. Select **Undo** to bring P13 back.
3. **Save current.json**. The file contains all 23 tasks. Compare the [fourth list](../watch/fourth.json) or [inspect both actual Spark readings](https://chenruixu728-wq.github.io/offer-or-ask/watch.html#P13). The four targets that need another reading are P35, P36, P13 and P32. One message supplies the first two.

## Prepare your own list

- **Start blank** for the first run. Use **+ Task** when one message covers several questions. Use **+ Add** for a separate message. **Add JSON files** can combine several one-message exports from the [earlier editor](../demo/updates.html). If one fails, none are added.
- **Open previous list** for later runs. Choose the last verified `list.json`, or the first delivery's `bulletins.json`. Edit it directly, or use **Load next list** to compare another complete list. This replaces the current list after confirmation. Inspect removals before continuing.
- **Use one speaker per message.** Enter two to six short, self-contained statements, one per line. Do not assume a new comment is the publisher's. Use the exact GitHub link and time. A blank link makes a practice example. Missing seconds or a missing time zone require another look at the source. The form converts an explicit offset to UTC.
- **Keep task IDs stable.** Start with a letter. IDs are case sensitive. Use distinct names for your tasks. Editing a shared speaker, link, message ID, timestamp or statement affects every task in that message. Changing one task's wording affects only that task. The editor refuses task IDs starting with a dash so that a single changed row can pass the Harness CSV check.
- **Review the plan.** A removal retires the old choice without starting inference. A returning item needs a fresh reading. A reordering of intact messages leaves the selected tasks unchanged. There are up to 20 undo steps in this tab. Keep original files outside the checkout. Apply each edit and download the current list before closing.

For a fresh first run, follow the [pinned runtime instructions](../docs/RUN.md). For later runs, follow the [watch commands](../watch/README.md#continue-your-own-list). The page estimates calls from two lists. It cannot verify the previous delivery, the identity of a writer or the truth of an offer. Compare its selected IDs to the CLI plan before spending compute.

## A browser download goes through local Spark

Select **Try a three-step practice list**. The fictional library notices have no links. Each button loads one input snapshot. Edits never rewrite the recorded readings.

| Step | Tasks now | Read again or new | Calls | Check |
| --- | ---: | ---: | ---: | --- |
| 1. Cover volunteer | 3 | 3 | 6 | T01 and T02 are invitations. Spark reads T03 as open twice. The writer check flags it. |
| 2. Organizer reply | 3 | 1 | 2 | The cover job is taken. T03 now points to line 1. |
| 3. Remove the other message | 1 | 0 | 0 | Only T03 remains. The watch still cites the second delivery. |

We entered two messages, saved the first list, reopened it and changed the second message. We then reopened that download and removed the first message. The three browser exports went straight into the command line. The third update ran without access to the weights. The first two used the same pinned 1.7B Q4_K_M model, local Harness, Windows host and Vulkan device as the [four checks](../watch/README.md).

Against the internal [plan](practice/PLAN.md), three of the four fresh paired readings matched both status and line. T03 first cited line 1 as an opening. We expected waiting on line 2. Read both [native trace and receipt records](practice/records.json) and the [comparison](practice/results.json). The repeated prompt is stored by digest and restored from the unchanged anchor instruction. These four readings exercise file handoff and error handling. They do not measure accuracy on new jobs. OpenAI Codex wrote the practice material and answer key, operated the browser tests and ran the local tools. There were no independent raters.

## Repeat the checks

Run from the repository root with Node 20+ and Python 3.11+. The following checks work offline without a model or package installation.

```sh
node updates/prepare/build.mjs --check
node --test updates/prepare/model.test.mjs updates/prepare/practice.test.mjs
node updates/check.mjs
```

The first command compares the standalone page with the form, stylesheet, saved examples and [same partition code](../since/plan.mjs) that the watch command uses. The tests change each message in eight ways, compare 152 plans against the CLI code, reconstruct two original deliveries in temporary folders and verify the retained reading after removal. This checks that both interfaces agree. Both interfaces use the same policy, so they can share a policy error.

For optional browser checks, use an installed Playwright Core and a local Chrome or Edge. If needed, set `PLAYWRIGHT_CORE` to the package directory. `node updates/prepare/browser.cjs chrome` and `node updates/prepare/browser.cjs msedge` open the downloaded file offline, exercise controls and compare the exported JSON byte for byte.
