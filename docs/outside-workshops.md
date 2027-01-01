# Workshops from outside

Three Needles works with three partners that it knows. This page explains the other way in: any workshop can run its own agent and answer, without our code, our platform or our permission.

**State:** built and tested on one computer and on GitHub. Nothing of it is published.

## The parts

```mermaid
flowchart LR
  buyer([Buyer]) -- "address, yes or no" --> page
  subgraph three [Three Needles, a web page]
    page[outside-page.js<br>steps and buttons] --> client[outside-client.js<br>A2A 1.0]
    client --> rules[outside-rules.js<br>checks every field]
    rules --> order[lead-order.js<br>planning and approval]
  end
  client -- "1. agent card<br>2. quote request" --> palm
  subgraph out [Another origin, another program]
    palm[Palm Row Uniforms<br>Python] --> own[(its own calendar,<br>costs and rules)]
  end
  three -. "the existing way, unchanged" .- partners[Three partners<br>with their own sites and agents]
```

| Step | What happens | Who decides |
| --- | --- | --- |
| Found | The page reads the workshop's public card. It sends nothing about the order | The buyer gives the address |
| Asked | One question goes out | The buyer sees it first, and allows it |
| Answered | The workshop answers with its own rules | The workshop |
| Checked | Our code checks who, when, which question, and every number | Three Needles |
| In the offer | The planner counts it like any other quote | The buyer presses the button |
| Approved | The whole offer, as always | The buyer |
| Held | Not possible. The contract has no holds, and the page never says "held" | Nobody |

## Why A2A

| Option | Why, or why not |
| --- | --- |
| **A2A 1.0, with one small extension** | Chosen. It has cards, messages, versions, errors and extensions. Any language can speak it, and official tools exist to check us |
| The starter kit's agent network | It connects sites that were made with the same kit, in the browser. It asks an outside workshop to adopt our framework |
| MCP | It connects an AI to tools. Here two independent parties speak, and no AI is needed |
| Our own protocol | Nobody else would know it |

We use a small part of A2A: the card, `SendMessage`, and errors. We do not use streaming, long tasks, push messages or signed cards. The contract with all its fields is in [contract/workshop-quote/v1](../contract/workshop-quote/v1/README.md).

## What stopped an outside agent before

- `partners.js` is a fixed list, written when the sites are built.
- A partner's quote arrives through the kit's own runtime, and holds use a window on the partner's site. Both need our kind of site.
- The request speaks in "sewing days" and a code, which only our own sites understand. The contract uses a date, a unit and plain facts.

The fixed list and the partners' way did not change.

## What an outside workshop can never do

It sends data, and nothing else. These rules are in code, and each has a test:

- It cannot approve, change the order, or hold anything.
- It cannot change our fee, or another workshop's price, share or hold.
- It cannot use the name or the address of a workshop that we know.
- A checked quote changes nothing until the buyer takes it in. That makes a new offer and ends an earlier approval.
- A quote counts for one order, and until its own end time. After that the offer cannot be approved with it.
- Unknown fields are ignored and shown by name. Its words are hidden when they promise something or hold a link.

## Security

| Danger | What we do | What stays open |
| --- | --- | --- |
| Somebody pretends to be another workshop | The identity is the web address. Card, endpoint and answer must be at the same origin | We do not know who owns an address |
| A card sends us to an inner network | There is no server of ours: the buyer's browser asks. A published page accepts only `https` and public names, and follows no redirect | A hostile name server can point a public name at an inner address. Browsers limit this; we cannot |
| A slow, broken or endless answer | 8 seconds, 64 KB, one more try at most, three questions for each order | |
| An old or stolen answer | `requestId`, `responseId`, sender, receiver and time must fit | Nothing is signed |
| False numbers | Limits, units, currency, dates, and its own card | Whether it really has the room. A quote is its word |
| Code in names or words | Shown as plain text only | |
| Secrets | There are none: no key, no cookie, no login. The buyer's name is never asked | The outside workshop sees the visitor's network address, like every website |

## Try it

    node build.mjs KIT
    node start.mjs KIT
    python3 outside/palm-row/server.py

Open http://127.0.0.1:8080/ and then **Ask a workshop from outside**. With all three partners asked, 500 uniforms cost EGP 181,226. Palm Row offers 60 at EGP 332, and the total becomes EGP 180,092. With 700 uniforms in 10 days, our partners leave 36 pieces without a workshop, and Palm Row closes that gap.

## Tests

| Test | What answers |
| --- | --- |
| `outside/palm-row/test_palm_row.py` | The outside program alone |
| `tests/outside.test.mjs`, names with `[real]` | The outside program, as its own process |
| `tests/outside.test.mjs`, names with `[hostile]` | A scripted server over real HTTP, that breaks one rule at a time |
| `tests/official-client.py` | The official A2A client asks the outside program. None of our code takes part |
| `contract/conformance.mjs` | Any agent that follows the contract |
| `tests/outside-page.mjs` | The whole way in Chrome, with the real programs |
| `tests/outside-browsers.mjs` | The short way in Firefox and WebKit |

`bash tests/outside-all.sh KIT MODULES` runs all of them, except the other browsers.

## Limits

- Palm Row is invented, and the same team wrote it. It proves that the contract works between separate programs. It does not prove that another company uses it.
- It is not published. It needs a place that can run Python, or any other server, over `https`.
- A hold at an outside workshop is not part of version 1.
- For another number or date, the workshop must be asked again. What-ifs do not count it.
- Our AI agents explain an outside workshop that is in the offer. They cannot find or ask one: only the buyer's buttons can.
- Prices must be whole Egyptian pounds.
