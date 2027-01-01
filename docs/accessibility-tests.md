# Accessibility tests that need a person or a real device

**None of the tests in this list has been done, except where the table says so.** A program checked colours, names, sizes and keyboard stops. It cannot hear a screen reader or hold a phone.

| Test | What a program already showed | Still needed |
| --- | --- | --- |
| Screen reader | axe-core finds no fault in any state of the five journeys | A person with NVDA |
| Keyboard alone, also the holds | `tests/without-ai.mjs`: offer, approval, both holds in the partners' windows, and the focus at the good news afterwards. In Chrome only | One person, without a mouse |
| Real phone and tablet | Chrome in the size of a phone and a tablet | One real iPhone, one real Android phone, and a tablet if there is one |
| Text at 200% | The text size was doubled: nothing scrolls sideways, no name is cut in the bar | Chrome's own zoom at 200%, by a person |
| Voice control | Nothing | Windows Voice Access, or Voice Control on an iPhone |

## Results

Write **Passed**, **Problem** or **Not done**. Not done is not a pass.

| Test | Date | Device, browser, version | Result | What happened |
| --- | --- | --- | --- | --- |
| A. Screen reader | | | Not done | |
| B. Keyboard alone | | | Not done | |
| C. iPhone | | | Not done | |
| C. Android | | | Not done | |
| C. Tablet | | | Not done | |
| D. Zoom at 200% | | | Not done | |
| E. Voice control | | | Not done | |

## A. Screen reader, 20 minutes

NVDA is free: [nvaccess.org](https://www.nvaccess.org/). Start it, then open Three Needles in Chrome or Firefox. Turn the screen away. `H` goes to the next heading, `B` to the next button, `Ins+Down` reads on.

1. Listen to the page from the top. Do you hear how many uniforms have a workshop?
2. Get the quotes. Is each question read aloud when it appears? Do you hear when the offer is ready?
3. In the offer, is each price read together with its workshop?
4. Approve, and open Blue Thimble to hold. Do you hear that a new window opened, and that the hold is done after you come back?
5. Let Blue Thimble change its terms. Do you hear that the approval ended?
6. In the plans, does each **Use this plan** say which plan?

It failed if something important changes and you hear nothing, or if you hear a button without a name.

## B. Keyboard alone, 10 minutes

Put the mouse away. `Tab` and `Shift+Tab` move, `Enter` and `Space` press, `Esc` closes.

1. Get the quotes, see the offer, approve.
2. Open each partner's window, hold, and come back.
3. Play Blue Thimble's owner, choose another answer with the arrow keys, and confirm.
4. Compare the plans and use one.
5. Look up the workshop from outside, and say No once.

It failed if you cannot see where you are, cannot leave a place, or land at the top of the page after a step.

## C. A real phone and a real tablet, 10 minutes each

The local address works only on the same computer, so this needs the published sites. Until then, write "Not done".

1. Do one full order with your thumb. Do the partner windows open, and do you find the way back? (Phones open them as new tabs, and may ask about pop-ups.)
2. Does the keyboard of the phone cover the field or the button?
3. Turn the phone. Is everything still there?
4. Is the last button covered by **Ask our agent**?
5. Lock the phone for a minute in the middle of an order. Does it go on?

## D. Zoom at 200%, 5 minutes

Chrome on a laptop, `Ctrl` and `+` until 200%. Do one full order. It failed if you must scroll sideways to read a line, if words lie on words, or if a button cannot be reached.

## E. Voice control, 10 minutes

Windows 11: **Settings > Accessibility > Speech > Voice access**. iPhone: **Settings > Accessibility > Voice Control**.

Say "Click Ask our partners", or "Click Ask without AI", then "Click Approve this offer". It failed if a button does not react to the words that stand on it. If two buttons have the same words, numbers should appear: say the number.
