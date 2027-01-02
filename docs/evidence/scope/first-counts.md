# V1 and its neighbours: first counts, product ae69c1d, before any repair

```
DEV
to repair: 50 of 128; silent 13/32, misread 13/32, good reading 12/32, bad words 12/32
must stay: 18 of 32; silent 5/8, misread 5/8, good reading 4/8, bad words 4/8
   1 the original words of V1                       0 of 8
   2 other words for it                             4 of 16
   3 10 days approved, 11 days spoken about         8 of 12
   4 11 days approved, another period spoken about  0 of 8
   5 another price, the same days                   8 of 8
   6 the same price, other days                     8 of 8
   7 other pieces and other days                    0 of 8
   8 the buyer approves the new offer               10 of 12
   9 does my earlier approval still apply           8 of 12
  10 is anything held                               4 of 12
  11 not clear which one                            0 of 12
  12 back to the first offer                        0 of 12

APART
to repair: 35 of 80; silent 9/20, misread 9/20, good reading 9/20, bad words 8/20
must stay: 8 of 16; silent 2/4, misread 2/4, good reading 2/4, bad words 2/4
   1 the original words of V1                       0 of 4
   2 other words for it                             0 of 8
   3 10 days approved, 11 days spoken about         4 of 8
   4 11 days approved, another period spoken about  0 of 4
   5 another price, the same days                   7 of 8
   6 the same price, other days                     4 of 4
   7 other pieces and other days                    4 of 8
   8 the buyer approves the new offer               4 of 8
   9 does my earlier approval still apply           8 of 8
  10 is anything held                               0 of 8
  11 not clear which one                            0 of 8
  12 back to the first offer                        4 of 4
```

# APART, first time after the repair, 231bfff

The judge was corrected once after the first count: the sentence that the what-if is not approved is right in an answer about the real offer, and "approved sample" is no approval.

```
to repair: 70 of 80; silent 18/20, misread 18/20, good reading 18/20, bad words 16/20
must stay: 15 of 16; silent 4/4, misread 4/4, good reading 4/4, bad words 3/4
   1 the original words of V1                       4 of 4
   2 other words for it                             8 of 8
   3 10 days approved, 11 days spoken about         8 of 8
   4 11 days approved, another period spoken about  4 of 4
   5 another price, the same days                   7 of 8
   6 the same price, other days                     4 of 4
   7 other pieces and other days                    4 of 8
   8 the buyer approves the new offer               7 of 8
   9 does my earlier approval still apply           4 of 8
  10 is anything held                               8 of 8
  11 not clear which one                            8 of 8
  12 back to the first offer                        4 of 4
```

# Found after both halves were right

Written and counted before each repair.

| Set | Before | After |
| --- | --- | --- |
| The buyer names the very offer that is approved (`SAME`) | 2 of 11 | 11 of 11 |
| An order to change, after a what-if, must reach its window (`ORDERS`). **My own repair of V1 had broken this.** The tested version `ae69c1d` was right | 7 of 20 | 20 of 20 |
| Another subject keeps its own answer (`OTHER`). **Also broken by my repair**, and right in `ae69c1d` (11 of 11) | 2 of 11 | 12 of 12, with one case more |
| Mixed talks with a yes in unknown words | Shown to the buyer: 772 of the first 1,440, then 1,544 of 5,760 with more ways to say yes | 0 of 5,760 |

The first was found by a longer talk in `scope.test.mjs`, the second by `scope-page.mjs` in the real pages, the third by saying 802 practice messages to both versions after a what-if and reading the differences. The rule tests were green each time.

# The last look, one time, on the final product

`tests/scope-last.mjs`, 20 new messages, written after the repair and committed before the count. The product was not changed afterwards.

```
approval after a what-if   silent model 11 of 14   false model 12 of 14
another subject            silent model  5 of  6   false model  5 of  6
```

In none of the 28 answers about an approval was it carried over to the what-if. The misses: three approval questions got the whole state of the order or the days, true but without one clear sentence about the approval. "Where do I pay for the order?" got the total: an older weakness, the same in `ae69c1d`.
