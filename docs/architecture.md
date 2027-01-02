# How Many Hands is built

Four websites, five agents and one rule: **each workshop decides for itself, and the buyer decides about the whole.** There is no server of ours between them, no database and no platform. Every workshop, price and order is invented.

```mermaid
flowchart LR
  buyer([The buyer]) --> page
  subgraph lead [Three Needles, its own address]
    page[The page] --> rules[Rules in code:<br>quotes, split, approval, holds]
    desk[order_desk<br>AI] --> rules
    contact[partner_contact<br>AI]
  end
  desk --> contact
  contact -- "one question each,<br>after the buyer's yes" --> A & B & C
  subgraph partners [Three partner sites, each at its own address]
    A[Safsaf<br>AI + own rules]
    B[Blue Thimble<br>AI + own rules]
    C[Corner Loom<br>AI + own rules]
  end
  page -- "hold, check, give back:<br>the partner's own window" --> partners
  page -- "signed answers,<br>open contract on A2A 1.0" --> X[A workshop from outside<br>its own program, any language]
```

## Who decides what

| Question | Decided by | Never by |
| --- | --- | --- |
| How many pieces, at what price, in how many days | Each workshop's own code (`workshop.js`, or its own program) | An AI model, or another workshop |
| Who makes how many, and the total | The lead's code (`planner.js`, `lead-order.js`) | An AI model |
| If we may contact a workshop | The buyer, one workshop at a time | An agent |
| If an offer is approved | The buyer, for one exact offer | An agent, a workshop, or a quote |
| If pieces are held | The workshop that owns them | The lead, or another workshop |
| If a hold counts | The lead's code, after it read the workshop's record | The word "yes" alone |
| What the buyer meant | Our patterns first, and the AI model for the rest | |
| How it is explained | The AI model, checked by `answer-guard.js` | |

## Seven states that never mix

| State | What makes it true | What ends it |
| --- | --- | --- |
| Question | The buyer allows a contact | The answer, or silence |
| Quote | The workshop's own code answers this exact question | Another order, its own end time, or the workshop |
| Offer | The split of all valid quotes | Any change. Each offer has a new number |
| Approval | The buyer's yes to that number | Any new offer |
| Hold | The workshop keeps its pieces | The workshop, its end time, or the lead gives it back |
| Checked hold | We read the workshop's record, and it fits the offer | Ten minutes, any new offer, or its end time |
| All held | Every partner's hold is checked for the approved offer | The same |

A real order is not in the list. This demo never makes one.

## When something changes

A workshop can leave, make fewer pieces, raise its price or ask for more time. It does that in its own window, inside its own limits, and at most three times for one order. It can also go silent, or its quote or hold can end.

1. The approval ends at once, and so does every earlier check.
2. The page plans without that workshop. Its new terms are **never taken by themselves**.
3. `recovery.js` tries every plan that is possible: with the new terms, without the workshop, with a workshop from outside, and split again for the lowest total. It tries them on a copy of the order, with the same rules that the order uses. So a plan always costs exactly what its preview said.
4. The buyer compares them, and chooses one. That makes a new offer.
5. The buyer approves it. Each workshop holds or is checked again. Holds that nobody needs are given back.

If no plan fits, the page says so. It shows what would help: another date, fewer uniforms, or a workshop from outside. The partners can be asked about at most two other plans for each order, so the talk between agents has an end.

## Trust boundaries

| Between | How | What protects it |
| --- | --- | --- |
| The lead's agents and a partner's agent | The starter kit's network, after a permission card | The quote comes from the partner's own code, and the browser knows its address. The agent's words are only words: `partner-words.js` shows what the quote itself shows, marks talk about itself as unchecked, and leaves out claims about the order. They can start nothing |
| The lead's page and a partner's records | The partner's own window, opened by a click | Each request has a one-time number. The answer must come from the right address, for this order, this offer and these terms |
| The lead's page and a workshop from outside | `https`, straight from the buyer's browser | The contract, the address, the time, the one-time number and the signature. See [outside-workshops.md](outside-workshops.md) |
| The AI model and the order | Tools with a fixed form | Reading tools change nothing. To change or approve, the browser asks the buyer |
| The judges' service and the AI provider | `service/`, a small Cloudflare Worker | The key stays there. It has a limit for each visitor and for the whole demo |

`tests/trust.test.mjs` reads every action of every site and fails if one gets more rights.

### Four kinds of evidence on the partners' board

| What | Example | Where it comes from | What we checked |
| --- | --- | --- | --- |
| A statement of an agent | "We cut every size by hand" | An AI model on the partner's site | Nothing. Shown as "Nobody checked this", or left out if it speaks about the order |
| A fact from the partner's rules | 144 pieces at EGP 330 | The partner's own code, at its address | That it came from there, answers this question, and that the numbers fit together |
| A fact from our own record | "Our record: it holds 144 pieces" | We read the partner's record in the last ten minutes | That the record fits the approved offer |
| An approval | "You approved this offer" | The buyer's own click | That it is for this exact offer |

Cryptography plays a part in only one place: a workshop from outside can sign its answers. That shows which key wrote an answer, and that it was not changed. It does not show that the answer is true: a signed lie is treated like every other lie (`tests/night-partners.test.mjs`).

### What no code here can prove

Who runs a web address. If a workshop tells the truth. If real cloth exists. If a delivery comes on time. The page says this to the buyer under **Who said what, and how sure we are**.

## Where the data is

| Data | Where | Who can read it |
| --- | --- | --- |
| The order, the offer, the history | The lead's storage in the buyer's browser | The lead's page |
| A partner's holds | That partner's storage in the same browser | That partner's pages and windows |
| Holds of a workshop from outside | Its own program | Its own program |
| A visitor's own AI key | The kit's storage for that page | That page and the AI provider |

Nothing is shared between browsers, so a hold here is a demo record.

## The files that matter

| File | What it does |
| --- | --- |
| `src/lead/js/lead-order.js` | Every rule about quotes, offers, approval, holds and changes. The only file that writes the order |
| `src/lead/js/planner.js` | The split: lowest total, or as few changes as possible |
| `src/lead/js/recovery.js` | What happened, and the plans after it |
| `src/lead/js/evidence.js` | Who said what, and how sure we are |
| `src/lead/js/what-if.js`, `options.js` | Other orders, with the same rules |
| `src/lead/js/request.js`, `mind.js` | What a message means, and what the talk was about |
| `src/lead/js/approval.js` | An approval belongs to one offer. No answer may say anything else |
| `src/lead/js/scope.js` | Which offer does a message mean: the one on the page, a what-if, or not clear? Every approval and hold is named with its offer |
| `src/lead/js/lowest.js` | The only place that decides if a total may be called the lowest |
| `src/lead/js/asks.js`, `size.js` | What a length of time, a price for one, a new size of the order or a yes belongs to. For these questions only our own sentences are shown |
| `src/lead/js/one-workshop.js` | Whose number is it: the order's, or one workshop's? If it is not clear, the page asks |
| `src/lead/js/answer-guard.js`, `record-check.js` | The check of an agent's words, and their comparison with the order |
| `src/shared/false-claims.js`, `promises.js`, `plain-words.js` | What no agent here may claim, numbers in the wrong place, and marks that a model leaves |
| `src/lead/js/partner-words.js` | What a partner's agent said: backed by its quote, only its own words, or not shown |
| `src/lead/js/partner-fetch.js` | 15 seconds for a partner's files, because the kit has no limit there |
| `src/lead/js/outside-rules.js`, `outside-client.js` | The open contract, from the lead's side |
| `src/shared/workshop.js` | One workshop's quote |
| `src/partner/js/hold-store.js` | One workshop's holds, and its owner's changes |
| `src/partner/bridge/bridge-actions.js` | What other sites may ask of a partner |
| `build.mjs`, `sites.config.json` | Make the four sites, their agents and their instructions |
