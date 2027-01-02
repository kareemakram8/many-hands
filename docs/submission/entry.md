# The entry: description, and what Devpost still needs

Draft of January 2, 2027. **Nothing is submitted.** The text fits product commit `795a5bc`. It is true for visitors only after that version is online.

## Title and one line

**Many Hands**

*One small workshop says yes to a big order: its agent asks the agents of workshops it trusts, each on its own website.*

## Description

**The problem.** A school needs 500 uniforms in 10 days. A small sewing workshop can make 200 in that time. Today it says no, or it joins a platform that decides for it.

**What Many Hands does.** The workshop's own website gets an agent. With the buyer's permission, it asks the agents of three partner workshops. Each partner has its own website, its own agent, its own rules and its own records. The buyer gets one offer, and nobody stands in the middle.

**How the agents work together**

1. The buyer asks for 500 uniforms in 10 days, and allows each contact.
2. Our agent sends every partner the same exact question. Each answer comes from that partner's own rules: how many, the smallest order, the price.
3. Code, and not the AI, divides the work and adds it up: 200 + 144 + 156 uniforms for EGP 181,226, with the fee and transport shown.
4. The buyer approves. Each partner then holds its pieces in a window on its own site.
5. One partner leaves. The approval ends by itself, the offer is worked out again at EGP 186,518, and the buyer decides again.

**Why it is an open agentic website.** Four sites describe five agents in public JSON files, and run them in the visitor's browser with neuro-san-web. A workshop outside our group can join too: we publish an open quote contract, a test program for it, and example agents. One example is a separate Python program that answers over A2A.

**AI with limits.** The agents read, ask and explain. They cannot set a price, approve an offer or hold a piece. Sentences that our code cannot support are replaced with facts from the page. This reduces wrong answers, and does not remove all of them.

**Try it without a key.** Press **Ask without AI**. The partners' own rules answer, and you can follow the whole order. With your own model key, the agents hold the conversation.

**What is real, and what is not.** The code, the four sites and the way they work together are real. The workshops, prices and orders are invented. Holds are demo records in your browser. We have no customers, and no real order was made.

**Built during the submission period.** The first commit is from December 30, 2026.

*Built with:* JavaScript, HTML, CSS, neuro-san-web, Python, A2A, Cloudflare Pages, and GLM-4.7-Flash on Cloudflare Workers AI for our tests.

> **Before you use it:** change sentences until they sound like you. Do not add a real-AI score until the next run is counted and you have read its answers.

## What Devpost asks for

Read on January 2, 2027: [front page](https://cognizant-agenticweb.devpost.com/), [rules](https://cognizant-agenticweb.devpost.com/rules).

| Needed | State |
| --- | --- |
| Public URL of a working agentic website, free for judges until **January 19, 3:00 am, Cairo** | **Not ready.** The version online is old. See [the deployment plan](../deployment-plan.md) |
| A public `.json` file that describes the agent network | In this version on all four sites. Check the public address after publishing |
| A `runtime` that runs the network in the browser | The same |
| An interface for visitors or agents | The same |
| Text description, in English | Draft above |
| Video under 2 minutes, public on YouTube, project running in a browser, **you explain it, not made by AI** | **Missing.** [Script and checklist](video.md) |
| One or more screenshots | Candidates exist. Take the final ones from the public site |
| If you used Mozilla Otari: your Otari e-mail, and one or two sentences about a problem | **You must say.** I know of no use by us. The kit only names an Otari address as an option for a visitor's own key |
| Optional: tools that others can use | Ready: quote contract, its test program, example agents |
| New, or clearly updated in the submission time (from November 12, 2026, Cairo) | Yes: first commit December 30, 2026 |
| You: of legal age, and in a country that may enter | **You confirm.** Egypt is not on the list of excluded countries |

The Devpost form can have more fields. I have not seen it, because it needs your account. Open a draft there early.

**Deadline: January 11, 2027, 6:00 pm, Cairo.** Our target is January 10. After the deadline the entry cannot be changed.

## Last check before "submit"

- [ ] `node deploy\check-hosting.mjs` passes on the public addresses
- [ ] You did the whole order in a private window, without a key, on the public site
- [ ] The same on a phone with mobile data
- [ ] The video opens in a private window, is under 2:00, and shows the published version
- [ ] Every number in the text is on the public page
- [ ] The README on GitHub describes the published version
- [ ] One person who does not know the project used it once (`docs/priority-5-human-test.md`). Until then, never write "tested with users"
- [ ] You read [what we may not claim](claims.md)
