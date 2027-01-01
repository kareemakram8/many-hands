# What Kareem can do

**Now: nothing.** The real-AI tests start by themselves on January 2, after 2:00 am in Cairo.

Later, in this order:

1. Read `docs/real-ai-failure-register.md` and, when it is there, `docs/kareem-real-ai-review.md` (15 to 20 minutes).
2. Do the human test in `docs/priority-5-human-test.md` with one person who does not know the project.
3. Decide about publishing. `docs/publishing.md` has the steps. Nothing is published without your yes.

To see this version on your own computer, in PowerShell:

```
git -C D:\mh\many-hands fetch
git -C D:\mh\many-hands switch validation/real-ai
cd D:\mh\many-hands
node start.mjs D:\mh\agentic-web
```

To go back to the version for the competition:

```
git -C D:\mh\many-hands switch four-sites
```
