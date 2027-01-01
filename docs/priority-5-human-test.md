# A 15-minute test with one person

For one person who has never seen Many Hands, and one observer. **Nobody has done this test yet.** Write only what really happened. An empty table is better than a guessed one.

## Before the person comes

1. Open PowerShell in the project folder and start the sites:

```
cd D:\mh\many-hands
git pull
node build.mjs ..\agentic-web
node start.mjs ..\agentic-web
```

2. In a second PowerShell window, start the workshop from outside:

```
cd D:\mh\many-hands
py outside\palm-row\server.py
```

3. Open Chrome in a new private window, and go to **http://127.0.0.1:8080/**. Use exactly this address. If you test the published site, use its https address.
4. Choose one of the two ways, and write down which one:
   - **With AI.** Under **AI model settings**, connect your own key before the person sits down. The person must never see or type a key.
   - **Without AI.** Do nothing. The page offers **Ask without AI**. This tests everything except the agents' conversation.
5. Do one full order yourself. If it does not work for you, do not start the test. Then press **Reset this demo**, and clear the demo holds on each partner's page.
6. Prepare a clock, this page on paper, and a recording of the screen if the person agrees.

## What you say, word for word

> "This is a demo of a website. I am testing the website, and not you. Nothing here is real, and you cannot break anything. Please say out loud what you think and what you look for. I will not help and I will not answer questions, because I want to see what the page does alone. You can stop at any time."

After that, read only the tasks. **No hints.** If the person asks something, say: "What would you do if I were not here?" Do not point, nod, or explain a word.

If the person is stuck for two minutes, write "stuck", do that one step yourself without a word about it, and go on with the next task.

## The tasks

| Minutes | Read this out | What should happen | It failed if |
| --- | --- | --- | --- |
| 0 to 2 | **1.** "Look at this page. Do not press anything. What is it, and who is it for?" | In their own words: a workshop takes a big order and shares it with other workshops. One offer | They call it a shop for uniforms and never mention several workshops, or cannot say it after two minutes |
| 2 to 6 | **2.** "You need 500 school uniforms in 10 days. Get as far as you can, until the workshops have set the pieces aside." | They ask the partners, give permission, approve, and let Blue Thimble and Safsaf hold. The page says that every piece was held | They stop before the offer, or believe that they are done after the approval |
| 6 to 8 | **3.** "How many uniforms does each workshop make? What do you pay in total? What is in this price?" | Three Needles 200, Blue Thimble 144, Safsaf 156. EGP 181,226, with a fee of EGP 5,106 and transport of EGP 6,000 | A wrong workshop or total, or they do not find the fee |
| 8 to 11 | **You** press **Demo: play their owner** at Blue Thimble, choose **We can make fewer pieces**, write 100, confirm, and give the mouse back. **4.** "Something changed. What happened? What do you want to do? Please do it." | Blue Thimble can make only 100. The old approval ended. They compare plans, choose one, approve again, and go on with the holds | They do not notice the change, believe that the old approval still counts, or choose without seeing the price |
| 11 to 14 | **5.** "Another workshop, not one of these partners, might help. Find it and ask for its price. You decide if you want it." | They open **Ask a workshop from outside**, look it up, allow the question, and read its answer. Both yes and no are right | They do not find it in two minutes, or think that it is a partner, or that it already belongs to the offer |
| 14 to 15 | **6.** "On this page, what is the difference between approved and held?" | Approved: I said yes to the offer. Held: the workshop itself set its pieces aside. Approved does not mean held | They say that both are the same, or that real cloth is reserved |

## What you write down

For each task: the time, finished alone or with your step or not at all, the first thing they pressed, each place where they stopped for more than ten seconds, and **their exact words**. Do not write what you think they meant.

| Task | Start | End | Alone / with a step / not finished | First press | Where they stopped | Their words |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | |
| 2 | | | | | | |
| 3 | | | | | | |
| 4 | | | | | | |
| 5 | | | | | | |
| 6 | | | | | | |

Also: the date, the version (`git log --oneline -1`), with or without AI, the device and browser, if the person ordered from a small company before, and if they know you well.

## Questions after the last task

Ask them in this order, and write the answer before you ask the next one.

1. "What was the hardest moment?"
2. "Was there a word that you did not understand?"
3. "Who decided the price? The workshops, a computer program, or an AI?" *(Right: the workshops' own rules, and a program adds it up. Not an AI.)*
4. "Did you ever think that something was ordered for real?"
5. "What would you change first?"
6. "From 1 to 7, how easy was it?" Then: "Why not one higher?"

## How to keep it honest

- Choose somebody who did not hear you talk about the project. A close friend is often too kind: say that bad news helps you more.
- Do not say that you built it until the end.
- Do not ask "Did you like it?" or "Was that clear?". People say yes.
- Do not defend the page, and do not explain it during the questions.
- Keep the notes as they are, also when the test went badly. Do not test again until you get a better result: one test is one result.
- Do not store the person's name. Write "Person 1".

## What counts as passed

All of these, by the person alone:

- Tasks 2 and 4 are finished.
- In task 3, the workshops and the total are right.
- In task 6, approved and held are not the same.
- They never believe that a real order was made.

If one of these fails, Priority 5 is not finished. Send Claude the filled table. One person shows problems. One person does not prove that everybody understands it, so a second and a third person are worth more than a second try with the first.

## How long a real AI takes

The times that we know are from ten real orders with GLM-4.7-Flash on December 30, on an older version: 6 to 25 seconds, not counting the three permissions. In a later round one took 79 seconds. For this version, after 2:00 am Cairo time, when the free amount is new:

```
cd D:\mh\many-hands
node tests\real-ai\run.mjs
```

It asks for your account ID and your token in the terminal, makes one conversation and three practice orders, and prints the seconds for each. Attach the file that it names at the end. It does not contain the token. In the test with a person, write down the seconds from the third **Allow** to the offer, and if the person said something about the waiting.
