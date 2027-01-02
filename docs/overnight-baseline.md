# Overnight sprint, January 2, 2027: the starting point

Taken before anything was changed. Started at 04:00, Cairo time.

| What | State |
| --- | --- |
| Branch | `validation/offline-trust`, clean working folder |
| Starting commit | `5ea8a20`. Product files are the same as in the tested commit `0028fef` |
| `four-sites` on GitHub | `783007b`, as before |
| `main` / `validation/real-ai` on GitHub | `e715118` / `bea6138` |
| Published sites | The older version from `four-sites`. Not touched |

**Protected files** (first 16 signs of SHA-256):

| File | Print |
| --- | --- |
| `tests/real-ai/campaign-cases.mjs` | `07911d066f79e3a6` |
| `tests/real-ai/unseen-cases.mjs` (the 89 and the 49) | `a13be1e54d5cd930` |
| `tests/real-ai/talk-cases.mjs` (the historical scoring) | `c2ac9b0cce192064` |
| `tests/real-ai/request.json` | `03064a1bf96954b3` |
| `tests/real-ai/start.json` | `f91db77ebe78122a` |
| Saved real-AI answers, step 1 and 2 | `eef37043f9ffa3f9`, `5a85d47b5da1a153` |

**Tests at the start** (on `0028fef`): 279 of 279 rule tests, 26 local runs, 21 of 21 GitHub jobs. The real-AI result stays 134 of 162, from January 2.

**Open issues at the start**, from the failure register: N-03 (a partner's agent offers to hold), N-05 ("we can start immediately"), N-10 in part, N-11 (a copied sentence), N-12 (empty or broken answers), N-13 ("it" taken for a workshop), N-14 (long answers). Everything corrected on January 2 waits for a real-AI run.

**Known limits at the start:** holds are demo records in one browser. R-01 was tested with real AI only with honest partners. Two messages are not understood without AI. The video, the screenshots for the form, a test with real people and the newest public version are missing.
