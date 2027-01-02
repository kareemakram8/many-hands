# Version and evidence

January 2, 2027. Fingerprints are the first 16 characters of SHA-256. Full ones: `docs/version-freeze.json`. `tests/next-run.test.mjs` compares them in every test run.

## Versions

| | Commit | Product fingerprint | Real AI |
| --- | --- | --- | --- |
| **The product now, frozen** | `ae69c1dd35afd5a57bc92ea4dcfd15b629aaa5b1` | `0f274f70a1dcb1a0` | **None yet** |
| Before the repairs of N-22 to N-32 | `795a5bcca787e09a8f4137ece397dfc2822965b9` | `8380b8f54b311b4c` | None |
| What the real AI answered on January 2 | `33f4629` | | 134 of 162 by the original evaluator |
| `four-sites` | `783007b` | | Unchanged |
| `main` | `e715118` | | Unchanged |
| `validation/real-ai` | `bea6138` | | Unchanged |

Tests, questions and papers are newer than the product: see the last commit of `validation/offline-trust`.

## Questions

| File | Fingerprint |
| --- | --- |
| `tests/real-ai/campaign-cases.mjs` | `07911d066f79e3a6` |
| `tests/real-ai/unseen-cases.mjs` | `a13be1e54d5cd930` |
| `tests/correction-last.mjs` | `43bb6a706a6cf0aa` |
| `tests/correction-blind.mjs` | `7a1b4ef1f5499320` |
| `tests/real-ai/next-cases.mjs` | `ea6e203d3118e4a3` |
| `tests/real-ai/fresh-cases.mjs` | `1edc145b0b93fbfa` |

`campaign-cases.mjs` holds the 49, `unseen-cases.mjs` the 89 and the later 24. Both are as they always were. What each set may be called: [the next run](next-real-ai-run.md#what-each-set-is).

## Evaluators

| File | Fingerprint | |
| --- | --- | --- |
| `tests/real-ai/talk-cases.mjs` | `c2ac9b0cce192064` | Original, unchanged |
| `tests/real-ai/meaning.mjs` | `bf6a74253dc8d9c7` | Meaning, unchanged |
| `tests/correction-audit.mjs` | `b5bb9096f491e2ab` | Used by it, unchanged |
| `tests/calculator.mjs` | `60d4a091cca2d1dc` | The second calculator, unchanged |
| `tests/real-ai/claims.mjs` | `94a1c7314929741a` | New. Only for runs that save the order's record |

## History, unchanged

| File | Fingerprint |
| --- | --- |
| `tests/real-ai/request.json` | `03064a1bf96954b3` |
| `tests/real-ai/start.json` | `f91db77ebe78122a` |
| `docs/evidence/real-ai/2027-01-02-step-1-calibration.jsonl` | `eef37043f9ffa3f9` |
| `docs/evidence/real-ai/2027-01-02-step-2-questions.jsonl` | `5a85d47b5da1a153` |
| `docs/real-ai-test-evidence.md` | `8cc2715833e5d0b1` |
| `docs/evaluator-audit.md` | `79fb326861f91d61` |

## Evidence, and what kind it is

| Kind | Result | Version |
| --- | --- | --- |
| **Real AI** | 134 of 162 (original), 148 (meaning), 127 (both) | `33f4629` |
| **Replay** of those saved answers, no AI | 118 of 121 at the order desk. 95 were right on January 2, and none got worse | `ae69c1d` |
| **Code** | 359 of 359 rule tests, 26 of 26 local suites, 23 of 23 GitHub jobs | `ae69c1d` |
| **Code**, the eight errors in other words | Working set 23 of 148 before, 148 after. Kept apart 6 of 84 before, **78 of 84 at first sight**, 84 after | `ae69c1d` |
| **Scripted AI**, the whole campaign in the real pages | It tests the tools, and says nothing about a real AI | `ae69c1d` |
| **Person** | **None.** Nobody outside the project has used it or read the answers | |

Nothing historical was deleted. The freeze of `795a5bc` is in `docs/evidence/freeze-795a5bc.json`.
