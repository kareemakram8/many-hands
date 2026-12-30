# Status

The one tracker for the remaining work. Updated December 30, 2026.

**AI model:** changed on December 30 by the owner, from Claude Sonnet 5.6 to GLM-4.7-Flash, because it is free. The pass rules did not change.

**Words used here.** *Local*: tests on one computer with a scripted AI model. *Rehearsed*: the same on five local https addresses, in Cloudflare's own local tools. *Real AI*, *published* and *by a person* are said only when it really happened. **So far, nothing here was tested with a real AI model, published, or tested by a new person.**

| ID | Task | Status | Evidence | Blocked by | Next |
| --- | --- | --- | --- | --- | --- |
| B-01, B-02 | Baseline; confirm order changes from the chat | Done | Local | | |
| B-03a | Tool for the real-AI runs, with GLM-4.7-Flash on Cloudflare's free plan | Done | Local: dry runs only. Cloudflare's real address was not tried yet | | B-03b |
| B-03b | One pilot workflow with real AI | Blocked | None | The owner's free Cloudflare account | B-03c |
| B-03c | Ten counted runs and six questions | Not started | None | B-03b | B-04 or B-05b |
| B-04 | Correct the instructions or settings | Not started | Only if B-03c fails | B-03c | |
| B-05a | Hostile partner, scripted | Done | Local and rehearsed: 27 of 27 | | |
| B-05b | Hostile partner, real AI | Not started | None | B-03c | |
| B-06a | The judges' service, with GLM or Claude | Done | Local: 32 of 32. Rehearsed in the browser | | B-06b |
| B-06b | Publish the service | Blocked | None | B-03c, the owner's approval | B-08 |
| B-07a | Prepare four sites for Cloudflare Pages | Done | Rehearsed: 37 of 37 hosting checks | | B-07b |
| B-07b | Publish four sites | Blocked | None | A Cloudflare account and approval | B-08 |
| B-08 | Test the published sites | Blocked | Tests ready | B-06b, B-07b | B-10 |
| B-09 | Safari and Firefox | Blocked | Not run. Chrome: 7 of 7 steps, local | B-07b, real devices | |
| B-10 | A person who has never seen it | Blocked | None | B-08 | B-13b |
| B-13a | Draft of the entry | Done | Draft only | | B-13b |
| B-13b | Video, screenshots and entry | Not started | None | B-08, B-09, B-10 | |
| UP-1 | Automatic uptime check | In progress | Local: times and test alert. Not active | `four-sites` as default branch, B-07b | Test the alert on GitHub |
| UP-2 | Try a recovery on the published sites | Blocked | None | B-07b | |
