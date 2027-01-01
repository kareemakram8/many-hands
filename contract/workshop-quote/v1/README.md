# The workshop-quote contract, version 1

One workshop's agent asks another workshop's agent: how many can you make, by when, at what price? The answer is data that a program can check. It is never an order or an approval. After the buyer's approval, the lead can also ask a workshop to hold its own pieces for a time, if the workshop offers that.

The contract is an extension of [A2A 1.0](https://a2a-protocol.org/latest/specification/), the open Agent2Agent protocol. A2A already says how agents find each other, how they send a message, and how they report errors. It does not say what a quote looks like. This contract adds only that.

**Extension URI:** `https://github.com/kareemakram8/many-hands/tree/four-sites/contract/workshop-quote/v1`

You may use any language, any framework and any AI model, or no AI at all. You need no account, no registry and no code of ours.

| File | What it is |
| --- | --- |
| `schemas/profile.schema.json` | What your agent card says about your workshop |
| `schemas/request.schema.json` | The question |
| `schemas/response.schema.json` | The answer |
| `schemas/hold-request.schema.json`, `schemas/hold-response.schema.json` | Optional: hold, check and release |
| `examples/` | A card, a question, all eight kinds of answer, and holds |
| `../../conformance.mjs` | A test that you run on your own agent |

## Build a compatible agent in five steps

1. **Serve your card** at `https://your-workshop.example/.well-known/agent-card.json`. Start from `examples/agent-card.json`.
2. **Answer questions** at the endpoint that your card names.
3. **Allow web pages to ask you.** The lead workshop is a web page, so its visitor's browser asks you directly. See [Web pages](#web-pages).
4. **Decide with your own rules.** Nobody tells you your price, your room or your answer.
5. **Run the test:** `node contract/conformance.mjs https://your-workshop.example`. Each line says PASS or FAIL, the rule, and what was wrong. It covers a normal quote, a refusal, a date that is too soon, an old question, a question for somebody else, broken input, the signature and the holds. `--json` gives one object for your own tools, and the exit code is 1 when a rule is broken

Two complete agents are in this repository. They share no code with each other or with the lead:

- `outside/palm-row`: Python, without any library. Quotes, holds and signs.
- `outside/sdk-example`: about 130 lines, made with the official A2A SDK for Python. Quotes only.

## The card

A normal A2A agent card with one entry for this contract in `capabilities.extensions`. Set `required` to `true`. Its `params` are your profile:

| Field | Meaning |
| --- | --- |
| `contractVersion` | `1.0` |
| `agentId` | The web origin that serves the card, such as `https://your-workshop.example`. Nothing else is accepted |
| `demo` | `true` if your data is invented |
| `operations` | `request_quote` is needed. `request_hold`, `check_hold` and `release_hold` are optional, and come together |
| `products` | For each: `category`, `units`, and the smallest and largest order that you ever take |
| `currencies` | Such as `EGP` |
| `quoteValidMinutes` | How long a quote of yours usually counts |
| `responseStatuses` | The kinds of answer that you give |
| `capacity` | `by_request`: your free room is not public. A question asks for it |
| `constraints` | Your own rules, as short sentences |
| `holdMinutes` | Optional. How long a hold of yours usually lasts |
| `signingKey` | Optional. Your public key, as a JWK. With it, you must sign every answer |
| `contact` | Optional |

`name`, `description` and `provider` are in the A2A card itself. All of it is self-declared. A reader shows it as your words, and uses it only to refuse an answer that breaks it.

`supportedInterfaces` needs `HTTP+JSON` or `JSONRPC`, with `protocolVersion` `1.0`, at the same origin as the card.

## The question

Sent as the one `data` part of an A2A message from `ROLE_USER`, with the headers `A2A-Version: 1.0` and `A2A-Extensions: <the extension URI>`. See `examples/a2a-request.json`.

| Field | Meaning |
| --- | --- |
| `requestId` | One question. The same ID means the same question |
| `from`, `to` | The origin and the name of each agent |
| `createdAt`, `expiresAt` | UTC. Do not answer after `expiresAt` |
| `orderRef` | A random name for the order. It says nothing about the buyer |
| `product` | `category`, a `specification` with a code and a text, and plain `attributes` such as colour |
| `quantity` | `amount` and `unit` |
| `deliverBy` | The last day on which the pieces can arrive, as a date |
| `pricing` | The `currency`, and `wholeUnits`: `true` means prices without decimals |
| `requirements` | Short sentences |
| `authorization` | `scope` is always `quote_only`. `contactAllowedBy` says who allowed this contact. It is a statement, and no proof |

JSON knows one kind of number. Read `500` and `500.0` as the same: some A2A tools send the second.

## The answer

Sent as one `data` part with `type` `quote_response`, in a `message`, or in the artifact of a completed `task`. See `examples/a2a-response.json`.

| `status` | Use it when | Also needed |
| --- | --- | --- |
| `accepted` | You can make all of it, in time | `offer`, `expiresAt` |
| `partial` | You can make a part, in time | `offer`, `expiresAt` |
| `counteroffer` | You can only do it on another day, or with another specification | `offer`, `expiresAt`, `changes` |
| `refused` | You do not want it, or you cannot | `reason` |
| `clarification` | You must know something first | `question` |
| `unavailable` | You cannot answer now | `retryAfter`, if you know it |
| `unsupported` | You do not support this currency or kind of question | `reason` |
| `error` | Something went wrong, or the question is not valid | `error` with `code` and `retry` |

An `offer` has `quantity`, `minimum`, `unitPrice`, `currency` and `deliverOn`. The price holds for every amount from `minimum` to `quantity.amount`, because the lead may need fewer than you offer.

Three rules matter most:

- **Only the fields count.** `explanation` is for people. A price that stands only there does not exist.
- **`binding` is always `false`.**
- **A counteroffer is not an answer to the order.** The lead shows it. It never uses it until the buyer changes the order and asks again.

You may add fields. Nobody has to read them, and the lead ignores them.

## Holds, if you offer them

A hold keeps your own pieces for one order, for a time that you choose. It is no order, no contract and no payment. The lead asks only after its buyer approved an offer with your quote in it.

Each request is a `data` part with `type` `hold_request`, sent the same way as a question. Every request has `requestId`, `from`, `to`, `createdAt`, `expiresAt`, `orderRef` and `authorization` with `scope` `hold_only`.

| `action` | Also sent | You answer with a `hold_response` |
| --- | --- | --- |
| `hold` | `quoteId` (the `responseId` of your quote), `quantity`, `unitPrice`, `currency`, `deliverBy` | `held`, or `not_held` with a `reason` |
| `check` | `holdId` | `held` with what your record shows now, or `not_held` |
| `release` | `holdId` | `released`, or `not_held` |

Your rules for a hold:

- Hold only on your own quote, for the same `orderRef` and the same sender, at your own price, and not for more than you offered.
- **One order has one hold.** A new `hold` for the same `orderRef` takes the place of the old one. So a lost answer can never take your pieces twice.
- `held` needs `holdId`, `quoteId`, `quantity`, `unitPrice`, `currency` and `expiresAt`. They must be exactly what was asked.
- `holdId` is a random name. Together with `orderRef` it is the only thing that lets somebody see or release the hold, so make it long and never show it to others.
- When a hold ends, it ends by itself. Nobody has to tell you.

The lead never counts a "yes" alone. It sends `check` and compares your record with the approved offer.

## Signed answers, if you want them

Put an Ed25519 public key on your card:

    "signingKey": { "kty": "OKP", "crv": "Ed25519", "x": "<43 characters>" }

Then every answer carries a signature in the metadata of the A2A message, or of the task, under the name `<the extension URI>/jws`. It is a compact [JWS](https://www.rfc-editor.org/rfc/rfc7515) with `alg` `EdDSA`. Its payload is the same JSON as your `data` part. The lead reads the payload, and not the copy beside it. An answer without a right signature is not used.

| A signature shows | It does not show |
| --- | --- |
| The answer comes from whoever has the key on your card, and nobody changed it | Who you are, or that your numbers are true |

Keep the secret key out of your code. The lead remembers your key and tells the buyer when it is another one later.

## Errors

| What is wrong | How you answer |
| --- | --- |
| It is no A2A message, or another A2A version | An A2A error, such as `VERSION_NOT_SUPPORTED` |
| The client does not name this extension | `EXTENSION_SUPPORT_REQUIRED` |
| A valid message with a question that you cannot accept: expired, for another agent, another contract version, a wrong `scope`, or a field is missing | `status: "error"` with a `code`. An A2A error is fine too. Never an offer |
| Too many questions | HTTP `429` |

Suggested codes: `request_expired`, `wrong_recipient`, `contract_version_not_supported`, `scope_not_supported`, `bad_quantity`, `bad_request`, `request_id_reused`.

**The same `requestId` again:** give the same answer. The first one may have been lost. If the content is different, answer with `request_id_reused`.

## Versions

- `1.x` may add optional fields and nothing else. A `1.0` agent can speak with a `1.3` agent.
- A change that breaks something gets a new number, a new folder and a new URI. A2A asks for this.
- An agent that gets a version that it does not know says so. It never guesses.

## Who is who

- **Your identity is your web address.** The lead opens `https://your-workshop.example` itself, and the certificate of that address is the only proof. So `agentId`, `from.id` and the endpoint must all be there.
- **A name proves nothing.** The lead shows your name beside your address. It refuses the name of a workshop that it knows already.
- **The question is not signed.** When a browser sends it, the browser adds the real `Origin` of the page, and a page cannot change that. Compare it with `from.id`. Other programs can write any `Origin`. So a quote must be safe to give to anybody.
- **There is no login.** A quote is safe to give to anybody. A hold is tied to the random `orderRef` and `holdId`. Limit how many holds one sender can have, and end them by themselves. Do not build a real order on this contract alone.
- A2A has signed cards. This contract signs the answers and not the card: the certificate of your address protects the card.

## Web pages

The browser lets a page read your answers only with these headers:

| For | Header |
| --- | --- |
| The card and every answer | `Access-Control-Allow-Origin: *` |
| The `OPTIONS` request to your endpoint | `Access-Control-Allow-Headers: Content-Type, A2A-Version, A2A-Extensions` |

`*` is right here, because there is no login and no cookie. Limit how many questions one address may send.

## When something does not work

| What you see | Likely cause |
| --- | --- |
| "It could not be reached" | The program is off, or a CORS header is missing. Run the test: it knows the difference |
| "It does not speak the quote contract" | The extension URI in your card is not exactly the one above |
| "Its card belongs to another address" | `agentId` has a path, a slash at its end, or another host |
| "Its endpoint is not at its own address" | The interface `url` has another host or port than the card |
| "Its price has decimals" | The question had `wholeUnits: true` |
| "It would deliver after the date" | Use `counteroffer` for another day |
| "Its answer is not signed with the key on its card" | Your card has a `signingKey`, and the signature is missing or was made with another key |
| "Its hold differs from your offer" | You held another number, price or quote than the request says |
| "The time does not fit" | Your computer's clock is wrong by more than five minutes |
| A published page refuses your address | It must be `https`, and a public name. `localhost` works only when the lead runs on your computer too |
