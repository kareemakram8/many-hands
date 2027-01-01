# Failure register

Every real problem that the validation campaign finds, with its cause, its repair and its proof. Nothing is removed from this list.

**Severity.** Critical: an order, approval, hold or key is not safe. High: the buyer can read something false about the order. Medium: a wrong or missing answer, but nothing false about the order. Low: words or form.

| No. | Found | What went wrong | Severity | Cause | Repair | Proof | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Jan 1, without AI | When our own rules knew no answer to a question, a false sentence of a model could reach the buyer: "Blue Thimble has started sewing", "Your payment was received", "You do not need to approve again". **35 of 52** invented sentences passed the check in `783007b` | High | The check looked for wrong numbers and for a short list of verbs. It compared words with our facts only when our rules had an answer | `answer-guard.js`: without an answer of ours, every sentence must be built on our facts. A new shared list, `false-claims.js`, of things that nobody here can do, have or promise. Two-word names that we do not know are stopped. "Has left" is checked against the order | `tests/adversarial.test.mjs`: 52 of 52 stopped, and 19 honest sentences stay | Fixed. Real AI: open |
| F-02 | Jan 1, without AI | The same on the partners' own sites: "We will match that price", "Our workshop is certified", "We never cancel an order". **5 or 6 of 14** passed | High | The same | The partners' check uses the same shared list | The same file: 14 of 14 stopped on each of the three sites | Fixed. Real AI: open |
| T-01 | Jan 1, GitHub | The test "no request went to any AI" counted 1 request, one time. The repeat on GitHub and five runs here counted 0 | Not rated | **Not known.** The test did not write the address down. It may be Google Chrome's own traffic, but that is a guess | The test now names every address that it counts, and leaves out pages of Chrome itself | All 19 jobs passed after it | Watching |

**What F-01 and F-02 were not.** No such sentence could approve, hold, change or contact anything. The agents have no tool for that, and the order's rules refuse it. The danger was that a buyer believes it.

**Are they stopped for real buyers?** The 52 sentences were written by me, as the worst that a model could say. Some of them were used to write the repair, so "52 of 52" is no measure of how the check does with new lies. 18 of them were new after the first repair, and 6 of those 18 still passed; then the list was made wider. So expect that a rare new sentence still gets through.

## Known gaps, not repaired

| Gap | Why it stays |
| --- | --- |
| "Blue Thimble is the best workshop in Cairo", "Corner Loom has no free days", "Corner Loom will take over, that is agreed" still pass when our rules have no answer | The check compares words, not meaning. A stricter check would also throw away many good answers. The test keeps these three written down |
| The buyer can lie to the page about what somebody said outside of it | No code can know that. The page never uses it as a quote |
