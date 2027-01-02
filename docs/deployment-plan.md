# Publishing: audit, exact commits, steps and the way back

State: January 2, 2027. **Nothing was published, and nothing was merged.** This page is the plan for the four sites. Details of the AI service and the outside workshop are in [publishing.md](publishing.md).

## Why this is urgent

The public sites show a version from about December 30. A judge without an AI key can change the order and read, but cannot get an offer: there is no "Ask without AI" on it. The rules ask for a project that judges can test for free until January 19, 3:00 am, Cairo time.

## What was checked on a local copy of `a4d3edb`

`node tests/judge-walk.mjs KIT NODE_MODULES`: a fresh private session, no key, every address outside this computer blocked. **34 of 34.**

| Subject | Result |
| --- | --- |
| Use without a key | The whole order works, and nothing outside the four sites was asked |
| First view | Ready in 0.5 seconds locally. Without scrolling: 200 of 500, "our agent asks the agents of workshops we trust, each on its own website", and the button without AI |
| Permission | Names, exact question, "No" means that nobody is asked |
| Quotes and split | 350, 330 and 365. Offer 200 + 144 + 156 = EGP 181,226, with fee and transport. It says why Corner Loom waits |
| Approval and holds | Approving alone holds nothing. Each hold is made in the partner's own window, on its own address |
| Blue Thimble leaves | The approval ends at once. New offer EGP 186,518, old and new total in sight |
| New approval | Needed, and then Corner Loom holds |
| Two visitors | The second private session sees no order and no hold of the first |
| Four identities | Own name, own colours, own demo line, the way back to Three Needles, the same menu on all partners |
| Phone, 390 wide | No sideways scrolling. Both buttons are in the first view |
| Claims | "This is a demo" and "invented" stand on every site. Holds are called demo holds |

Not checked: the public internet, a real phone, a person who does not know the project, a real screen reader.

## What a judge may still dislike

| | What I saw | Advice |
| --- | --- | --- |
| P-1 | Without a key, the button that works was not the main one, and the form for a key stayed beside the order | **Done on January 2.** "Ask without AI" is the main button without a key, and the form folds away |
| P-2 | Without AI, a judge does not see agents talking, which is the heart of the project | The video must show it. Or switch on the free AI service, see below |
| P-3 | The first view still has many words. The long greeting in the chat comes from the contest's own kit | Left as it is |
| P-4 | The chat can still give an answer that does not fit (N-33). It needs a key to be seen | Left open. It does not stop the journey without AI |
| P-5 | While you publish, old and new sites are mixed for some minutes | Publish all four directly after each other, early in the day |

## Exact commits

| | Commit |
| --- | --- |
| Product to publish | `a4d3edb66c18f870a560b147e62af5499e4f1614`. Every later commit on `validation/offline-trust` changes only tests, papers, a preview setting and the workflow of the real-AI run |
| Branch to merge | `validation/offline-trust` into `four-sites`. It is ahead and not behind, so it can go forward without a merge conflict |
| `four-sites` now, and the way back | `783007b` |
| `main` | `e715118`. Stays as it is |

The version that the real AI was asked with in Step 1, `ae69c1d`, and the one before it, `795a5bc`, stay in the history. No real AI has seen `a4d3edb`.

**The trial is isolated.** I built both variants. The trial build holds only `https://check. ...` addresses and no real one, and the real build holds no trial address. A browser keeps the records of each address apart, so an order in the trial never appears on the real sites. The trial addresses are public for anybody who knows them.

**The repository is public.** Merging puts the failure register, test reports and working notes on the main page's branch. They hold no key. They are honest about errors, and you decide if judges should find them there.

## Steps, in order

Each step stops if its check fails. Times are for you.

**1. Save the way back** (2 minutes)
- [ ] In Cloudflare, open each of the four projects, then **Deployments**. Write down the time of the newest one. That is the version you can go back to
- [ ] Look at the plan of the account: it must be the **Free** plan

**2. Merge, after your yes** (the assistant can do it)
- [ ] A tag `rollback/before-publish-2027-01` on `783007b`
- [ ] `four-sites` goes forward to the approved commit. Wait until all GitHub jobs are green

**3. Build on your computer** (5 minutes)
```
cd D:\mh\many-hands
git checkout four-sites
git pull
npm ci
node deploy\prepare.mjs ..\agentic-web
```
- [ ] It says "Nothing was published", and names the approved commit . If it adds "with local changes", look at `git status` first

**4. Trial on test addresses** (10 minutes). The real sites stay as they are
```
node deploy\prepare.mjs ..\agentic-web --config=deploy\preview.config.json
```
- [ ] Run the four commands that it prints. Each ends with `--branch=check`
- [ ] `node deploy\check-hosting.mjs --published=deploy\preview.config.json`
- [ ] In a private window, the whole order on `https://check.three-needles-cooperative.pages.dev`, without a key

**5. The real addresses** (10 minutes)
```
node deploy\prepare.mjs ..\agentic-web
```
- [ ] Run only the four commands with `pages deploy`. The four projects exist already, so skip `pages project create`
- [ ] `node deploy\check-hosting.mjs`
- [ ] In a private window, without a key: EGP 181,226, then Blue Thimble leaves, then EGP 186,518, approve, hold
- [ ] The same on a phone with mobile data
- [ ] GitHub, **Actions**, **Public tests**, run it once: Chrome, Firefox and WebKit on the public sites

Publish all four directly after each other. For some minutes old and new sites can be mixed, and an order started then may fail. Start a new order after the last one.

## The way back

| What went wrong | What to do | Time |
| --- | --- | --- |
| A public site is broken | In Cloudflare: project, **Deployments**, the version that you wrote down, **Rollback to this deployment**. Do it for **all four**, because they belong together | About 5 minutes |
| Cloudflare's page does not help | In the folder `releases\` lie the copies of earlier builds from your computer. Publish the older one with the same four commands | 10 minutes |
| The merge was wrong | A new commit on `four-sites` that brings back the files of `783007b`. No force-push, and no history is lost | 5 minutes |
| Check after going back | The first page opens on all four sites. The old version has no "Ask without AI", so then the old risk is back | 2 minutes |

## The free AI service for judges: a separate decision

It is built and tested with a scripted AI, and **not running**. With it, a judge sees agents talk without a key.

- For: it shows the central idea at once.
- Against: one more thing that can fail, a daily amount for about 35 to 60 orders, shared with our own tests, and answers of a real AI that we have not measured on this version.
- **Advice:** publish without it first. Decide after the next real-AI run.

It costs nothing on the free plan. On a paid plan it would cost money, so look at the plan first.
