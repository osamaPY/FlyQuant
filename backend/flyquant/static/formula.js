// Turns a line of text into real maths notation (MathML, built into every browser).
//   [a/b] fraction   √{a} root   a^{b} raised   a_{b} lowered   "plain words"
//   #f{1.3} a number in the colour of symbol f, so you can see which number went where
//   a − b subtracts, −b (no space) is a negative number
const TOKENS = /"[^"]*"|#\S?|\$?\d[\d,]*(?:\.\d+)?%?|\p{L}\p{L}+|\S/gu;
const node = (name, ...children) => { const el = document.createElementNS("http://www.w3.org/1998/Math/MathML", name); el.append(...children); return el; };

export function formula(text, inks = {}) {
  const tokens = text.replace(/[+−](?=\S)/g, (sign) => (sign === "+" ? "⊕" : "⊖")).match(TOKENS);
  let at = 0;
  // Words, also ln or tanh, get a small space next to letters and numbers. Signs like = bring their own.
  const wordy = (el) => el.localName === "mtext" || (el.localName === "mi" && el.textContent.length > 1);
  const gap = () => { const space = node("mspace"); space.setAttribute("width", "0.32em"); return space; };
  const row = (stop) => {
    const items = [];
    while (at < tokens.length && tokens[at] !== stop) {
      const next = item(), last = items.at(-1);
      if (last && [last, next].some(wordy) && ![last, next].some((el) => el.localName === "mo")) items.push(gap());
      items.push(next);
    }
    at += 1;
    return node("mrow", ...items);
  };
  const group = () => (tokens[at] === "{" ? (at += 1, row("}")) : atom());
  const ink = (el, symbol) => { if (inks[symbol]) el.setAttribute("class", `ink-${inks[symbol]}`); return el; };
  function atom() {
    const token = tokens[at];
    at += 1;
    if (token === "[") return node("mfrac", row("/"), row("]"));
    if (token === "√") return node("msqrt", group());
    if (token[0] === "#") return ink(group(), token[1]);
    if (token[0] === '"') return node("mtext", token.slice(1, -1));
    if (token === "⊕" || token === "⊖") { const sign = node("mo", token === "⊕" ? "+" : "−"); sign.setAttribute("form", "prefix"); return sign; }
    if (/^\$?\d/.test(token)) return node("mn", token);
    return ink(node(/^\p{L}/u.test(token) ? "mi" : "mo", token), token);
  }
  function item() {
    let base = atom();
    while (tokens[at] === "^" || tokens[at] === "_") { const raised = tokens[at] === "^"; at += 1; base = node(raised ? "msup" : "msub", base, group()); }
    return base;
  }
  const math = node("math", row());
  math.setAttribute("display", "block");
  return math;
}
