# Version and evidence

Checked on January 2, 2027. Fingerprints are the first 16 characters of SHA-256. Full ones: `docs/version-freeze.json`, and `tests/next-run.test.mjs` compares them in every test run.

## The version

| | Commit | State |
| --- | --- | --- |
| **Corrected product** | `795a5bcca787e09a8f4137ece397dfc2822965b9` | Frozen |
| Product files (`src`, `service/src`, `build.mjs`, `sites.config.json`) | 8380b8f54b311b4c | The same today |
| Product that the real AI answered on January 2 | `33f4629` | Kept |
| `four-sites` | `783007b` | Unchanged |
| `main` | `e715118` | Unchanged |
| `validation/real-ai` | `bea6138` | Unchanged |
| Public sites | About December 30, 2026. The exact commit stands in `releases\` on your computer | Old |

## What changed after `795a5bc`

| Commit | Changed | Product |
| --- | --- | --- |
| `82b07e1` | Three papers: judge checklist, overnight report, failure register | No |
| `ff890f7` | The freeze file | No |
| `24d193f` | The fresh questions | No |
| `56d55ba` and later today | The runner, the lock in `real-ai.yml`, the evaluation program, the judge's walk, a preview setting, and papers | No |

## Questions, scores and requests: unchanged

| File | Fingerprint |
| --- | --- |
| `tests/real-ai/campaign-cases.mjs` (the 49) | `07911d066f79e3a6` |
| `tests/real-ai/unseen-cases.mjs` (the 89, and the newer 24) | `a13be1e54d5cd930` |
| `tests/real-ai/talk-cases.mjs` (original evaluator) | `c2ac9b0cce192064` |
| `tests/real-ai/meaning.mjs` (second evaluator) | `bf6a74253dc8d9c7` |
| `tests/real-ai/request.json` | `03064a1bf96954b3` |
| `tests/real-ai/start.json` | `f91db77ebe78122a` |
| `docs/evidence/real-ai/2027-01-02-step-1-calibration.jsonl` | `eef37043f9ffa3f9` |
| `docs/evidence/real-ai/2027-01-02-step-2-questions.jsonl` | `5a85d47b5da1a153` |
| `docs/real-ai-test-evidence.md` | `8cc2715833e5d0b1` |
| `docs/evaluator-audit.md` | `79fb326861f91d61` |

**One thing is not as you wanted it.** The 49 are unchanged, but not unseen any more. See [the plan of the next run](next-real-ai-run.md#what-you-should-know-first).

## Results, and what each one proves

| Result | Version | Kind | Where |
| --- | --- | --- | --- |
| 134 of 162 by the original evaluator, 127 by both, 28 disagreements | `33f4629` | **Real AI** | `docs/real-ai-test-evidence.md` |
| Saved answers played again: 118 of 121 at the order desk, 36 of 39 at the partners | `795a5bc` | Replay, no real AI | `docs/overnight-report.md` |
| 334 rule tests, browser suites, 22 of 22 GitHub jobs | `795a5bc` | Code | `docs/overnight-report.md` |
| 345 of 345 rule tests: the 334 and 11 new ones for the prepared run | `795a5bc` with today's tests | Code | `tests/` |
| Full local round on `975a1c9`, which has the same product: 25 of 25 runs ended well, journeys 88 of 88, without AI 18 of 18. GitHub on `56d55ba`: 22 of 22 jobs | The same product | Code | This page |
| 32 of 32, the judge's walk | `795a5bc` | Code, private session, no key | `tests/judge-walk.mjs` |
| 140 of 172 in the dry run of the next test, 31 of 50 fresh | `795a5bc` | **Scripted AI.** It tests the tools | `docs/next-real-ai-run.md` |
| Real AI on the corrected version | `795a5bc` | **Does not exist** | |

No historical report or result was deleted or changed. The failure register has 8 new lines.
