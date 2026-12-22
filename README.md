# FlyQuant

**A fruit fly teaches you to think like a quant, starting from zero. Its brain is real.**

100% vibe coded. A human had the ideas, AI wrote the code, and neither of us is a neuroscientist or a financial adviser.

![The start screen: a fruit fly at its desk waves at you](docs/start.jpg)

FlyQuant is a course you play in 3D. In 29 short lessons it goes from "what is a price?" to a trained fly brain that trades Bitcoin. In the last one you bring your own idea and race that brain. The brain is a real piece of a fruit fly: 3,463 of its 139,255 neurons, wired as in the animal. Behind 17 of the lessons is the real maths, with real numbers inside the formulas, and an honest answer to two questions: why does this work, and why can it fail?

| | |
|---|---|
| ![1,024 tiny flies on a table](docs/luck.jpg) | ![Three flies in the clothes of three jobs](docs/team.jpg) |
| **From zero.** 1,024 flies flip coins. One is right ten times in a row. Is it a genius? | **Three jobs, three flies.** The researcher doubts, the developer builds, the trader decides how much to risk. |
| ![One big neuron that listens to five others](docs/neuron.jpg) | ![The fly thinks: its brain in a thought bubble, three votes below](docs/desk.jpg) |
| **One neuron.** A real one, with its real partners. Can you silence it? | **One day of a trading fly.** Three numbers in, a wave through the brain, one vote out. |
| ![The whole brain after the worst day of Bitcoin](docs/brain.jpg) | ![The maths page of the luck lesson](docs/maths.jpg) |
| **Its brain, from any page.** Play the thought, stop it at any step, pick a neuron, redo its sum by hand. | **The real maths.** Move the sliders, watch the numbers change, see where the idea breaks. |
| ![A red mountain of school years, a small hill of exam years](docs/years.jpg) | ![Your idea as a rule, and what it did in the old years](docs/idea.jpg) |
| **The $47 million mistake.** What a fly earns on days it has learned by heart, and what is left of it on new ones. | **Your own idea.** Say it in your own words. It becomes a strict rule, and you see what it would have done. |

## What you learn

| Chapter | Lessons | The idea you leave with |
|---|---|---|
| Basics | Price, First bet, Luck, A rule, Three jobs | A feeling is not enough. |
| Researcher | Returns, Candles, Edge, Signal, Backtest, Overfitting | Most ideas are luck. Try to prove yours wrong. |
| Developer | Data, One neuron, The brain, Training, Orders | A good idea dies in a bad machine. |
| Trader | Bet size, Hedge, Risk, Options | Survive first. |
| Watch me trade | My plan, One day, All years, Did it work? | A result means nothing without an honest test. |
| Final test | Your own idea against the trained fly | All of it together. |

Every lesson works the same way: one idea, one sentence, one button. You guess first, then you see, and every step has a hint or an explanation. Every lesson has its own address, so you can reload, go back or send somebody a link to it. Four checkpoints ask three questions each, and the prize is a part of your own trading robot. The 35 quant words you collect stay at hand: where one turns up again, press it.

The numbers on the page are computed from the data, not typed in. A few of them, from daily Bitcoin prices since September 2014:

- Bitcoin rose on 52% of all days. That is almost a coin flip.
- On 12 March 2020 it fell 37%. The bell curve expects a day that wild, up or down, once in 842 sextillion years.
- On 20 March 2020 it closed 0.1% higher, after swinging 17% during the day. Only the candle knows that.
- To guess how wild the next week will be, 3 candles are as good as about 11 closing prices.
- A trend signal that looks proven (t = 2.6) shrinks to 1.7 once you count that some days are much wilder than others.
- A robot that peeks at the answer on just 1 day in 20 turns $2 into $18. That is how quiet a data leak is.

## Your idea against the fly

For the final test you type an idea, in any language: "buy after three red days, keep it for a week". A language model turns it into a rule made of 13 kinds of blocks, and you can change every number in it. Then plain maths takes over:

1. **Old years, 2015 to 2022.** Try as often as you like. The page counts your tries, because the best of many tries always looks clever.
2. **New years, since 2023.** One single run, against the trained fly and against simply holding Bitcoin.
3. **Skill or luck?** 300 blind flies make the same bets as your rule, just as many and just as long, but on random days. Only a rule that beats 95 of 100 has shown something.

That translation is the only thing the language model does. It writes nothing you read, sees no result and never trades. Its answer is data, and the server checks every field of it. It also has to say no: "buy at the lowest price of the year" needs to know the future, and "buy when Elon tweets" needs the news.

How good is it? `scripts/grade_translator.py` asks it 80 ideas in eight languages. The instructions were improved with 60 of them at hand, and 59 of those came out right. The other 20 were asked only once, after the last change, and all 20 were right.

**Switch it on:** put a [DeepSeek](https://platform.deepseek.com) key in the file `.flyquant/deepseek.key` in your home folder, or in the environment variable `DEEPSEEK_API_KEY`. An idea costs less than a tenth of a cent. Only what you type is sent there, and the key never leaves the server. Without a key you choose one of five ready ideas and change its numbers. Any other server that speaks the same language works too: set `FLYQUANT_LLM_URL` and `FLYQUANT_LLM_MODEL`, and `FLYQUANT_LLM_FLOOR` to 0.

**Nobody can spend your money:** one visitor gets 4 new ideas a minute and 15 a day, everybody together 150 a day for each running server. The same idea twice costs nothing, and with less than $20 left in the account nobody can ask at all. Whatever somebody talks the model into, only blocks and numbers come out, so it is no free chatbot either.

## What is real, and what is not

| | |
|---|---|
| **Real** | 3,463 neurons traced from one fruit fly, their main branches, and 2,526,108 synapses in 103,774 connections. Every price, and one snapshot of the Coinbase order book. |
| **True to life** | The fly's body: about 800 lenses per eye, five long veins in each wing, two knobs that keep it in balance, and the striped tail of a female, because this brain came from a female. |
| **Computed** | The firing. A model works out each neuron's rate from that day's prices, live. Nobody recorded a fly while it traded. |
| **Simulated** | Coin flips and possible futures. They use dice, and the lessons say so. |
| **Invented** | The meaning. We decided that some vision cells feel the daily return and that some neurons running to the body vote "buy". |
| **Cartoon** | The clothes, the eyebrows and the feelings. There is no fear neuron in this model. But when you watch it trade, every face answers to a real number of that day. |
| **Translated by an AI** | Only your own idea in the final test, from your words into a rule. |
| **Pretend** | The money. FlyQuant cannot place an order anywhere. |

## How the brain trades

1. **Eyes.** Each day three numbers go into 750 vision neurons: the daily return, the 10-day momentum and the 10-day volatility.
2. **Middle.** The signal travels 8 steps through the real connections. GABA and glutamate neurons calm their targets, the rest excite them.
3. **Neck.** Three groups of descending neurons (913 cells) vote buy, hold or sell. The loudest group after step 8 wins, and the trade fills at the next day's first price, minus 0.1%. You can watch the vote change on the way.

Each step, a neuron adds up what its partners send and squashes the result:

```
rate = 0.65 * rate + 0.35 * tanh(max(0, 4 * sum(weight * partner_rate) + bias + input))
```

Training can make a connection stronger or weaker, and shift how easily a neuron fires. It can never add a connection, remove one, or turn an exciting one into a calming one. The wiring stays the fly's own.

| Term | Years | Used for |
|---|---|---|
| School | 2014 to 2020 | Training |
| Practice | 2021 and 2022 | Choosing which fly graduates |
| Final exam | 2023 to 2026 | Grading only. Never used to train a fly or to choose one |

A round that spends more than 80% of the practice days on one side cannot be chosen. Always holding, or never buying, is not a decision.

**How to read the picture.** A living brain is never dark, so showing every active neuron would only show noise. Here a line lights up when its neuron is louder than in the same brain on a day without any news. What you see is what the news does: it starts in a few hundred neurons of the eyes and runs down to the neck.

## Results

25 flies went to school on an RTX 3060 laptop, 26 minutes in all: four training plans with five random starts each, then the best plan again with scrambled wiring. The plan and the fly were chosen by their practice years. Only after that did anybody look at the exam. The chosen fly may also bet on a fall, and in training it earned nothing for simply always owning Bitcoin.

$10,000 became:

| | School, 2014 to 2020 | Practice, 2021 and 2022 | Final exam, 2023 to 2026 |
|---|---|---|---|
| This fly | $47,241,494 | $53,124 | **$16,080** |
| Just holding Bitcoin | $766,671 | $5,654 | **$27,034** |

**It does not beat Bitcoin.** The $47 million are the best lesson of this project: the fly had trained on those days, so it knew the answers by heart. On practice days it looked great too, but it was picked because it did. The exam is the only honest number. There it made 61% in four years, and just holding made 170%.

The exam in detail:

| | $10,000 became | Worst drop | Sharpe ratio |
|---|---|---|---|
| This fly, 107 trades | $16,080 | −72% | 0.49 |
| Just holding Bitcoin | $27,034 | −66% | 0.76 |
| A fly that never trained | $1,523 | −93% | −0.76 |
| 5 flies with the real wiring, on average | $14,165 | −68% | 0.39 |
| 5 flies with scrambled wiring, on average | $5,778 | −73% | −0.06 |

- **Skill or luck?** With a Sharpe ratio of 0.49 you would have to watch it for about 17 years to be fairly sure it has any skill at all.
- **Does the wiring of a real fly help? Nobody knows.** In the exam all five flies with the real wiring beat all five with scrambled wiring. In the practice years it was the other way round: the scrambled ones scored 0.50 on average, the real ones 0.35. One test says yes, the other says no.
- **It learned by heart.** Its best practice round was number 90 of 300. After that the school score kept climbing while the practice score fell below zero. And that best round stands all alone between much worse ones, which is what luck looks like.

### The day the fly froze

The first GPU runs all ended the same way: the fly voted "hold" every day, forever. In training the votes were scored so sharply that "hold" reached 100% within ten steps. After that the learning signal fell from 0.15 to 0.00005 and nothing could change its mind. Softer votes during training fixed it. The trainer now prints that signal at every checkpoint, so a frozen fly is easy to spot.

## Run it

You need Python 3.12 and the FlyWire files, which are not in this repository.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[data,train,test]"
```

Put these FlyWire v783 downloads from [Codex](https://codex.flywire.ai/api/download) in `data/raw/`: `neurons.csv`, `classification.csv`, `connections_princeton.csv`, `consolidated_cell_types.csv`, `coordinates.csv`, `names.csv`, `visual_neuron_types.csv`. The skeleton archive `sk_lod1_783_healed.zip` goes in `data/unused/skeletons/`.

```powershell
.\.venv\Scripts\python.exe scripts\build_data.py
.\.venv\Scripts\python.exe scripts\export_brain.py
.\.venv\Scripts\python.exe scripts\fetch_market.py --market bitcoin
.\.venv\Scripts\python.exe scripts\fetch_market.py --market ether
.\.venv\Scripts\python.exe scripts\fetch_market.py --market book
.\.venv\Scripts\python.exe scripts\train.py --reward timing --short --seed 5
.\.venv\Scripts\python.exe scripts\run_demo.py
.\.venv\Scripts\python.exe -m uvicorn flyquant.api:app --port 8791
```

Then open http://127.0.0.1:8791. An NVIDIA GPU is used for training if PyTorch can see one. Training saves its state at every checkpoint, resumes where it stopped, and waits when the GPU reaches 84 °C. One training step on 512 market days took 157 ms on an RTX 3060 laptop GPU and 862 ms on the same laptop's processor.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
node --test tests/test_maths.mjs
```

## Under the hood

| Part | What it does |
|---|---|
| `backend/flyquant/engine.py` | The brain model and the backtest (NumPy, SciPy) |
| `backend/flyquant/api.py` | Read-only FastAPI server: replays days over a WebSocket, computes the firing live, explains any neuron's sum |
| `backend/flyquant/idea.py` | Turns words into a checked rule. A wrong answer of the language model gets one more try and never reaches the page |
| `backend/flyquant/static/` | The page: plain JavaScript and three.js, no build step |
| `backend/flyquant/static/maths.js`, `rules.js` | Every formula of the lessons and the engine that runs your rule, tested on their own |
| `scripts/train.py` | Training on the fixed wiring (PyTorch, CPU or CUDA). Before saving a fly it proves that PyTorch and NumPy compute the same votes |
| `scripts/export_brain.py` | Packs the main branches of 3,463 real neurons into 4 MB |
| `scripts/run_demo.py` | Grades the fly and saves every neuron's rate for every market day |

How to put it online is in [DEPLOY.md](DEPLOY.md). The vision and the to-do list are in [VISION.md](VISION.md).

## Honest limits

- A real neuron is far more complicated than one number per step.
- Which neuron means "buy" is our choice, not biology.
- Three numbers about old prices is very little to trade on, and one exam period proves little either way.
- Your own idea can only use old prices and the calendar, and it trades once a day.
- Costs are 0.1% per trade. No taxes, no borrowing fees.
- Prices come from Yahoo Finance and Coinbase and are not in this repository.

## Where the ideas come from

<details>
<summary>The original papers behind the lessons</summary>

| Lesson | Read the original |
|---|---|
| Price | [Bernoulli, Exposition of a New Theory on the Measurement of Risk, 1738](https://www.econometricsociety.org/publications/econometrica/browse/issue/1954/01/1) |
| Luck | [Fama and French, Luck versus Skill in the Cross-Section of Mutual Fund Returns, 2010](https://econpapers.repec.org/RePEc:bla:jfinan:v:65:y:2010:i:5:p:1915-1947) |
| Returns | [Cont, Empirical Properties of Asset Returns, 2001](https://econpapers.repec.org/RePEc:taf:quantf:v:1:y:2001:i:2:p:223-236) |
| Candles | [Parkinson, The Extreme Value Method for Estimating the Variance of the Rate of Return, 1980](https://econpapers.repec.org/RePEc:ucp:jnlbus:v:53:y:1980:i:1:p:61-65) |
| Edge | [Bernoulli, Ars Conjectandi, 1713](https://library.si.edu/digital-library/book/jacobibernoulli00bern) |
| Signal | [Moskowitz, Ooi, Pedersen, Time Series Momentum, 2012](https://econpapers.repec.org/RePEc:eee:jfinec:v:104:y:2012:i:2:p:228-250), [Harvey, Liu, Zhu, … and the Cross-Section of Expected Returns, 2016](https://www.nber.org/papers/w20592), [White, A Heteroskedasticity-Consistent Covariance Matrix Estimator, 1980](https://www.econometricsociety.org/publications/econometrica/1980/05/01/heteroskedasticity-consistent-covariance-matrix-estimator-and) |
| Backtest | [Sharpe, The Sharpe Ratio, 1994](https://web.stanford.edu/~wfsharpe/art/sr/sr.htm) |
| Overfitting | [Bailey and others, Pseudo-Mathematics and Financial Charlatanism, 2014](https://scholarworks.wmich.edu/math_pubs/40/), [Lo, The Statistics of Sharpe Ratios, 2002](https://econpapers.repec.org/RePEc:taf:ufajxx:v:58:y:2002:i:4:p:36-52) |
| The brain | [Dorkenwald and others, Neuronal Wiring Diagram of an Adult Brain, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11446842), [Shiu and others, A Drosophila Computational Brain Model, 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11446845/), [Lappalainen and others, Connectome-Constrained Networks, 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11525180/) |
| Training | [Kingma and Ba, Adam: A Method for Stochastic Optimization, 2014](https://arxiv.org/abs/1412.6980) |
| Orders | [Almgren and Chriss, Optimal Execution of Portfolio Transactions, 2001](https://www.risk.net/journal-risk/2161150/optimal-execution-portfolio-transactions), [the SEC on Knight Capital, 2013](https://www.sec.gov/news/press-release/2013-222) |
| Bet size | [Kelly, A New Interpretation of Information Rate, 1956](https://homepage.sns.it/marmi/esameIUE/kelly.pdf) |
| Hedge | [Gatev, Goetzmann, Rouwenhorst, Pairs Trading, 2006](https://econpapers.repec.org/RePEc:oup:rfinst:v:19:y:2006:i:3:p:797-827) |
| Risk | [RiskMetrics Technical Document, 1996](https://www.msci.com/research-and-insights/paper/1996-riskmetrics-technical-document) |
| Options | [Black and Scholes, The Pricing of Options and Corporate Liabilities, 1973](https://www.cs.princeton.edu/courses/archive/fall09/cos323/papers/black_scholes73.pdf) |

</details>

## Credit

Brain data: [FlyWire](https://flywire.ai) FAFB v783, public release, [CC BY-NC 4.0](https://flywire.ai/guidelines), so non-commercial use only. Please cite Dorkenwald et al. and Schlegel et al., Nature 2024. FlyWire has nothing to do with this project and should not be blamed for it.

Built with [three.js](https://threejs.org) (MIT). Fonts: Bagel Fat One and Figtree (OFL). Not investment advice.
