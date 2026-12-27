# List editor integration check

Use the two fictional notices in fixtures.json. They are practice material. Neither describes a real engagement. Freeze this plan and the wording before asking the model.

1. From a blank list, enter the two messages by hand or through the visible form controls. Give the first two tasks to the same message. Supply its timestamp as 2026-10-15 14:04:07+08:00. Keep source links blank. Apply each edit. Export the full list and check all three IDs, source roles and UTC values. Expect six planned calls.
2. Reopen the browser download as the previous list. A repeated open should initially show zero planned calls. Change the second message to the later publisher update. Export without touching JSON. The next list should retain three tasks with only T03 selected for two calls.
3. Reopen that update and remove the first message. Expect one task left, two retired and zero calls. Confirm that Undo restores all three. Repeat the removal and save.
4. Without editing those downloads, use them for a local Harness delivery, then two live watch updates. Compare the plan against the actual task IDs and calls before launching. Disable access to the model for the last update. The watch verifier should reopen the final check, including the original two launches. No source links means practice only.
5. Check that each output has the named task and that prompts saw both orders. Compare the results to the following internal readings. In the first round T01 is open on line 1, T02 open on line 2 and T03 waiting on line 2. In the second, T03 is taken on line 1. Report any differences or holds. This tests handoff and retention. It cannot estimate real-world accuracy or show a human time saving.
