# The workshop-quote contract, version 1

One workshop's agent asks another workshop's agent: how many can you make, by when, at what price? The answer is data that a program can check. It is never an order, an approval or a reservation.

The contract is an extension of [A2A 1.0](https://a2a-protocol.org/latest/specification/), the open Agent2Agent protocol. A2A already says how agents find each other, how they send a message, and how they report errors. It does not say what a quote looks like. This contract adds only that.

**Extension URI:** `https://github.com/kareemakram8/many-hands/tree/four-sites/contract/workshop-quote/v1`

You may use any language, any framework and any AI model, or no AI at all. You need no account, no registry and no code of ours.

| File | What it is |
| --- | --- |
| `schemas/profile.schema.json` | What your agent card says about your workshop |
| `schemas/request.schema.json` | The question |
| `schemas/response.schema.json` | The answer |
| `examples/` | A card, a question and all eight kinds of answer |
| `../../conformance.mjs` | A test that you run on your own agent |

## Build a compatible agent in five steps

1. **Serve your card** at `https://your-workshop.example/.well-known/agent-card.json`. Start from `examples/agent-card.json`.
2. **Answer questions** at the endpoint that your card names.
3. **Allow web pages to ask you.** The lead workshop is a web page, so its visitor's browser asks you directly. See [Web pages](#web-pages).
4. **Decide with your own rules.** Nobody tells you your price, your room or your answer.
5. **Run the test:** `node contract/conformance.mjs https://your-workshop.example`

Two complete agents are in this repository. They share no code with each other or with the lead:

- `outside/palm-row`: Python, without any library.
- `outside/sdk-example`: about 130 lines, made with the official A2A SDK for Python.

## The card

A normal A2A agent card with one entry for this contract in `capabilities.extensions`. Set `required` to `true`. Its `params` are your profile:

| Field | Meaning |
| --- | --- |
| `contractVersion` | `1.0` |
| `agentId` | The web origin that serves the card, such as `https://your-workshop.example`. Nothing else is accepted |
| `demo` | `true` if your data is invented |
| `operations` | Version 1 has one: `request_quote` |
| `products` | For each: `category`, `units`, and the smallest and largest order that you ever take |
| `currencies` | Such as `EGP` |
| `quoteValidMinutes` | How long a quote of yours usually counts |
| `responseStatuses` | The kinds of answer that you give |
| `capacity` | `by_request`: your free room is not public. A question asks for it |
| `constraints` | Your own rules, as short sentences |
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
- **There is no login and no key.** Version 1 only reads prices. Do not build an order on it.
- A2A has signed cards. Version 1 does not ask for them and does not check them.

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
| "The time does not fit" | Your computer's clock is wrong by more than five minutes |
| A published page refuses your address | It must be `https`, and a public name. `localhost` works only when the lead runs on your computer too |
