// The quant maths behind the games. Plain functions, no drawing, tested in tests/test_maths.mjs.
export const YEAR = 365; // Bitcoin never closes
export const FEE = 0.001; // 0.1% per trade, about what a crypto exchange charges

export const mean = (a) => a.reduce((sum, x) => sum + x, 0) / a.length;
export const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((sum, x) => sum + (x - m) ** 2, 0) / (a.length - 1)); };
export const sharpe = (returns) => { const wobble = sd(returns); return wobble > 0 ? (mean(returns) / wobble) * Math.sqrt(YEAR) : 0; };
export const quantile = (a, share) => { const sorted = Float64Array.from(a).sort(), place = share * (sorted.length - 1), low = Math.floor(place); return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (place - low); };
export const worstDrop = (money) => { let top = 0, worst = 0; for (const value of money) { top = Math.max(top, value); worst = Math.min(worst, value / top - 1); } return worst; };

export function correlation(a, b) {
  const ma = mean(a), mb = mean(b);
  let top = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i += 1) { top += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return top / Math.sqrt(da * db);
}

// Seeded dice, so a game can be replayed exactly (mulberry32).
export function dice(seed) {
  let state = seed >>> 0;
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), state | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const returnsOf = (prices) => prices.slice(1).map((price, i) => price / prices[i] - 1);

// Money of every player after every `every` flips. `rolls` holds one random number per flip.
export function flipCoins(rolls, players, flips, chance, every) {
  const stops = flips / every, paths = new Float32Array(players * (stops + 1));
  for (let player = 0; player < players; player += 1) {
    let money = 0;
    for (let flip = 0; flip < flips; flip += 1) {
      money += rolls[player * flips + flip] < chance ? 1 : -1;
      if ((flip + 1) % every === 0) paths[player * (stops + 1) + (flip + 1) / every] = money;
    }
  }
  return paths;
}

// Sort days by a signal, cut them into five equal groups, and average what happened the next day.
// How sure is the link between x and y? `plain` is ρ√n and expects all days to be equally wild. `careful` counts that they are not (White, 1980).
export function proof(x, y) {
  const mx = mean(x), my = mean(y);
  let xy = 0, xx = 0, yy = 0, noise = 0;
  x.forEach((value, i) => { const a = value - mx, b = y[i] - my; xy += a * b; xx += a * a; yy += b * b; });
  x.forEach((value, i) => { const a = value - mx; noise += (a * (y[i] - my - (xy / xx) * a)) ** 2; });
  const link = xy / Math.sqrt(xx * yy);
  return { link, plain: link * Math.sqrt(x.length), careful: xy / Math.sqrt(noise) };
}
export function fifths(signal, next) {
  const order = signal.map((_, i) => i).sort((a, b) => signal[a] - signal[b]);
  const group = new Uint8Array(signal.length), sums = [0, 0, 0, 0, 0], counts = [0, 0, 0, 0, 0];
  order.forEach((day, rank) => { const g = Math.min(4, Math.floor((rank * 5) / order.length)); group[day] = g; sums[g] += next[day]; counts[g] += 1; });
  return { group, means: sums.map((sum, g) => sum / counts[g]) };
}

const averages = new WeakMap(); // the overfitting lesson asks for the same few averages hundreds of times
export function average(prices, days) {
  if (!averages.has(prices)) averages.set(prices, new Map());
  const known = averages.get(prices);
  if (known.has(days)) return known.get(days);
  const out = new Float64Array(prices.length).fill(NaN);
  let sum = 0;
  prices.forEach((price, i) => { sum += price - (i >= days ? prices[i - days] : 0); if (i >= days - 1) out[i] = sum / days; });
  known.set(days, out);
  return out;
}

// Own Bitcoin while the fast average is above the slow one. Decide at a close, earn from the next day on.
export function robot(prices, fast, slow, from, to, { size = 1, off = 0 } = {}) {
  const quick = average(prices, fast), calm = average(prices, slow), returns = [], sides = [];
  let side = 0;
  for (let day = from; day <= to; day += 1) {
    const wanted = Number.isNaN(calm[day - 1]) ? 0 : quick[day - 1] > calm[day - 1] ? size : off * size;
    returns.push(wanted * (prices[day] / prices[day - 1] - 1) - FEE * Math.abs(wanted - side));
    sides.push(wanted);
    side = wanted;
  }
  return { returns, sides };
}

// Grow $1 with a fixed bet size. Once you are wiped out, you stay out.
export function grow(returns, size = 1) {
  const money = new Float64Array(returns.length + 1);
  money[0] = 1;
  for (let i = 0; i < returns.length; i += 1) money[i + 1] = money[i] * Math.max(0, 1 + size * returns[i]);
  return money;
}

// Possible futures made by drawing real days at random. Shape: paths x (days + 1), as growth of $1.
export function futures(returns, paths, days, roll, drift = 0) {
  const out = new Float32Array(paths * (days + 1));
  for (let path = 0; path < paths; path += 1) {
    let value = 1;
    out[path * (days + 1)] = 1;
    for (let day = 1; day <= days; day += 1) { value *= 1 + returns[Math.floor(roll() * returns.length)] - drift; out[path * (days + 1) + day] = value; }
  }
  return out;
}

// Chance that a bell-curve number lands more than z wobbles above the middle (Abramowitz and Stegun 26.2.17).
// Far out that formula is too rough, so there it uses the series for the tail (26.2.12).
export function tail(z) {
  if (z < 0) return 1 - tail(-z);
  const height = Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI), t = 1 / (1 + 0.2316419 * z);
  if (z > 5) { const s = 1 / (z * z); return (height / z) * (1 - s * (1 - s * (3 - s * (15 - s * 105)))); }
  return height * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
}
export const bell = (x) => tail(-x); // chance to land below x
export function bellSpot(chance) { // the other way round: below which x does this share land?
  let low = -9, high = 9;
  for (let i = 0; i < 60; i += 1) { const x = (low + high) / 2; if (bell(x) < chance) low = x; else high = x; }
  return (low + high) / 2;
}
// How far out the luckiest of n bell-curve numbers lands on average (Bailey and López de Prado, 2014).
export const luckiest = (n) => (n < 2 ? 0 : 0.4227843351 * bellSpot(1 - 1 / n) + 0.5772156649 * bellSpot(1 - 1 / (n * Math.E)));
export const normal = (roll) => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll()); // Box and Muller

// Average growth per day with a fixed bet size. Minus infinity means wiped out.
export const growth = (returns, size) => { let sum = 0; for (const r of returns) { if (1 + size * r <= 0) return -Infinity; sum += Math.log(1 + size * r); } return sum / returns.length; };

// Own Bitcoin today if it rose yesterday, fees paid. On `share` of the days the robot cheats and looks at today's return first.
export function peek(returns, share, roll) {
  let money = 0, before = false; // money is counted in powers of ten
  for (let day = 1; day < returns.length; day += 1) {
    const now = roll() < share ? returns[day] > 0 : returns[day - 1] > 0;
    money += Math.log10((1 + (now ? returns[day] : 0)) * (now === before ? 1 : 1 - FEE));
    before = now;
  }
  return money;
}

// How wild a day was, measured by its highest and lowest price (Parkinson, 1980).
export const candleWobble = (high, low) => Math.log(high / low) / Math.sqrt(4 * Math.LN2);

// How well does the wildness of the last `days` days foretell the average move of the next `ahead` days? 0 is blind, 1 is perfect.
export function foresee(squares, moves, days, ahead) {
  const past = [], next = [];
  let before = 0, after = 0;
  for (let i = 0; i < moves.length; i += 1) { // day i enters the future, day i - ahead moves from the future to the past
    after += moves[i];
    if (i >= ahead) { after -= moves[i - ahead]; before += squares[i - ahead]; }
    if (i >= ahead + days) before -= squares[i - ahead - days];
    if (i >= ahead + days - 1) { past.push(Math.sqrt(Math.max(0, before) / days)); next.push(after / ahead); }
  }
  return correlation(past, next);
}
// How many closing prices know as much about the next week as a few candles do?
export function candleTest({ returns, high, low }, candles = 3, ahead = 7) {
  const moves = returns.map(Math.abs), closes = returns.map((r) => r * r), goal = foresee(returns.map((_, i) => candleWobble(high[i + 1], low[i + 1]) ** 2), moves, candles, ahead);
  const scores = Array.from({ length: 20 }, (_, i) => foresee(closes, moves, i + 1, ahead));
  return { goal, scores, need: scores.findIndex((score) => score >= goal) + 1 };
}

// Black-Scholes price of crash insurance (a put) with no interest.
export function blackScholesPut(price, strike, dailyWobble, days) {
  const wobble = dailyWobble * Math.sqrt(days), d1 = Math.log(price / strike) / wobble + wobble / 2;
  return strike * bell(wobble - d1) - price * bell(-d1);
}

// How far two prices have drifted apart, in units of their usual wobble over the last `window` days.
export function stretch(a, b, window) {
  const gap = a.map((price, i) => Math.log(price / b[i]));
  return gap.map((value, i) => { if (i < window - 1) return NaN; const recent = gap.slice(i - window + 1, i + 1); return (value - mean(recent)) / sd(recent); });
}

// Every time the band stretched past `limit`: bet on it snapping back, for at most `patience` days.
export function snapBacks(a, b, z, limit, patience) {
  const trades = [];
  for (let day = 0; day < z.length - 1; day += 1) {
    if (!(Math.abs(z[day]) > limit)) continue;
    const side = -Math.sign(z[day]);
    let end = Math.min(day + patience, z.length - 1), snapped = false;
    for (let later = day + 1; later <= end; later += 1) if (Math.sign(z[later]) !== Math.sign(z[day])) { end = later; snapped = true; break; }
    trades.push({ day, end, side, snapped, profit: side * (a[end] / a[day] - 1) - side * (b[end] / b[day] - 1) });
    day = end;
  }
  return trades;
}

// Buy for `dollars` from the cheapest offers up. Returns coins received and the last bucket touched.
export function eatBook({ dollars, coins }, spend) {
  let left = spend, got = 0, last = 0;
  for (last = 0; last < dollars.length; last += 1) {
    const taken = Math.min(left, dollars[last]);
    got += dollars[last] ? (coins[last] * taken) / dollars[last] : 0;
    left -= taken;
    if (left <= 0) break;
  }
  return { coins: got, last: Math.min(last, dollars.length - 1), left };
}
