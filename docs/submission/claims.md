# What we may say, and what we must not say

State: January 2, 2027, product commit `a4d3edb`. Every line on the left has evidence in the repository.

## We may say

| Claim | Evidence |
| --- | --- |
| Four separate websites with five agents, each described in a public JSON file | `dist/*/agent-manifest.json` after a build, and the kit's own check |
| No server of ours stands between the workshops | `docs/architecture.md` |
| The buyer allows each contact, and "No" means that nobody is asked | `tests/without-ai.mjs`, `tests/judge-walk.mjs` |
| Prices, sums, approvals and holds are made by code, and no AI can set them | `tests/night-states.test.mjs`: 500 random steps with the whole record checked |
| When a partner leaves or changes its terms, the approval ends and the offer is worked out again | `tests/recovery.test.mjs`, `tests/recovery-page.mjs`, `tests/judge-walk.mjs` |
| The whole order works without an AI key | `tests/judge-walk.mjs`: a private session, all outside addresses blocked. **On a local copy.** On the public site only after publishing |
| A workshop with its own software can answer through an open contract | `contract/`, `outside/palm-row/`, 60 contract checks |
| The official A2A tools can read the example agent | `tests/`, 46 checks. Say "one message, its card and errors", and not "full A2A" |
| 376 rule tests, and browser tests in Chrome, Firefox, WebKit and the real Safari | GitHub Actions for the commit. Name the number of the version that you submit |
| A real model was tried: GLM-4.7-Flash, January 2, 2027, 162 questions, 134 right by our fixed word rules, and 127 accepted by both of our checking programs | `docs/real-ai-test-evidence.md`. **Always add:** on version `33f4629`, before several corrections |
| We found errors in that run, corrected them, and repeated the saved answers through the corrected code | `docs/correction-report.md`. This is a replay, and no new real-AI test |

## We must not say

| Never | Why |
| --- | --- |
| "The corrected version passed with real AI", or any score for it | No real AI was asked on `a4d3edb`. On `ae69c1d` it was one order and 8 questions, and one answer was misleading |
| "134 of 162" without the version | It belongs to the older version |
| "Tested with users", "people like it", "easy to use" | Nobody outside the team has used it |
| Customers, orders, income, partner companies, savings | There are none. All workshops are invented |
| "Reserved", "booked", "guaranteed" about the holds | They are demo records in one browser |
| "Secure", "safe for production", "no wrong answers" | Our tests find errors. They do not prove that none are left |
| "Works with every agentic website", "full A2A or MCP support" | We show one contract and a part of A2A |
| "The first", "the only", "nobody else" | We did not check everybody |
| "Accessible to everyone" | Automatic checks and keyboard tests passed. No person with a screen reader tried it |
| "Independent tests" | The same author wrote the code, the questions and the evaluators |
| "The agents negotiated" | They ask and answer. Nobody bargains over a price |
| "Free AI for judges" | The AI service is not running. Say "without an AI key" |
