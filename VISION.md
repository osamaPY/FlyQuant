# FlyQuant: the vision and the to-do list

100% vibe coded: a human has the ideas, AI writes the code.
If work stops halfway, start here.

## The vision

You press Start, and a fruit fly with a real fly brain teaches you to think like a quant.

- **Not trading basics.** The real quant work: finding an edge, building the machine, controlling the risk.
- **For someone who starts from zero.** One idea at a time, one sentence, one button. Never chaotic.
- **Three jobs, three costumes.** The researcher (lab coat), the developer (hoodie), the trader (suit). Each fly explains its job and shows it.
- **You do it, you don't read it.** Every idea is a small 3D game on real data. You guess first, then you see.
- **The flies are alive.** They fly around, press buttons, cheer, panic and look at you.
- **Bitcoin only for now.** Later: gold and others.
- **You leave knowing quant words** and what they mean, because you used every one of them.
- **Honest.** Real data, real brain, computed firing. Show the losses too. That it is vibe coded is told here in the repository, not on the page.
- **Resume-worthy.** Something you want to show people.

## The experience

Start screen, then one path of 29 lessons in six chapters: Basics, Researcher, Developer, Trader, Watch me trade, Final test. The menu shows the whole way, and the [README](README.md) has the list.

How a lesson teaches: one idea, one sentence, one button at a time. Guess first, then see. No word is used before it is explained. Every step has a hint or an explanation. Every checkpoint gives you a part of your own robot, and in the final test you put your own idea into its head.

Lessons end with word cards (plain meaning, one line of Python). They are collected in "Words", and a collected word can be pressed wherever it turns up again.

17 lessons have a second tab, **The maths**: the real formula with real numbers, why it works, why it can fail, one question, the original paper.

**My brain** opens from every page: press one button, and the news of a real day runs through the brain, one sentence for every step. Only what the news changes lights up. Then stop it anywhere, pick a neuron and redo its sum.

When you watch the fly trade, it feels something: every face and every sentence answers to a real number of that day.

**The language model has one job.** In the final test it turns the player's own words into a strict rule. No chat, no voice, no text written by a machine.

## Rules that never bend

1. Neurons light up only from rates the model computed. No decorative sparks.
2. Prices and the order book are real. Money is always pretend. The project never places a real order.
3. Anything simulated (coin flips, possible futures) is called simulated on screen.
4. Numbers in the text are computed from the data, not typed in.
5. Exam years (2023 on) are never used to train or to choose a fly.
6. Pick the winning fly by its practice score, before looking at any exam result. A round that sits on one side for more than 80% of the practice days makes no decisions and cannot win.
7. Not investment advice, not neuroscience.

## To do

### The experience
- [x] 29 lessons from zero, guided, with a hint or an explanation at every step
- [x] The maths behind 17 of them, with "why it works" and "why it can fail"
- [x] Its brain from any page, guided, showing only what the news changes, and the sum of any neuron
- [x] Its plan as a map, its account, and what tipped each decision
- [x] Your own idea in your own words, tested on old years and raced against the fly
- [x] Proper 3D models: a fly with real anatomy, sewn clothes, a desk with a working screen, things for every job
- [x] Test as a beginner on desktop and phone, keyboard, reduced motion, missing data
- [ ] Let a few real beginners play it, and fix what they do not understand

### The fly
- [x] Trainer that resumes, watches GPU temperature and proves it matches the replay engine
- [x] Fix the frozen fly: sharp votes in training made it "hold" forever (see README)
- [x] Move the brain, backtest and trainer from SPY to Bitcoin, with the option to go short
- [x] A first fly from a short run on a normal processor. It loses to simply holding Bitcoin, and the page says so
- [x] Train 4 plans x 5 seeds on the GPU laptop (profit or timing reward, with or without shorting), then the best plan with scrambled wiring as a control
- [x] Choose by practice only: the timing reward with shorting, seed 5. It loses to holding in the exam, and the page says so
- [x] The winner is in `runs/trained-001/`, the nine others with the same plan in `runs/controls/`
- [ ] Find out whether the real wiring helps: more seeds, more markets, more exam years. So far one test says yes, the other says no

### Ship it
- [x] README with real results, including where the fly loses, and new pictures in `docs/`
- [x] The GPU results in the README
- [x] `.gitignore` that only lets FlyQuant files in
- [x] First commit, FlyQuant files only
- [x] Easy to find your way: back and next arrows, "you are here" in the menu, an address for every lesson
- [x] Ready for the web: fixed upload list, site check, guide in DEPLOY.md
- [ ] Push it to GitHub, put it on Vercel, connect the domain (steps in DEPLOY.md)

### Later
- [ ] Gold and other markets
- [ ] More games: pairs with more coins, market making, walk-forward tests, factor models

## Picking it up again

The saved fly lives in `runs/trained-001/`. Training resumes from its last checkpoint when the same command is run again.

```powershell
.\.venv\Scripts\python.exe -m uvicorn flyquant.api:app --port 8791
```
