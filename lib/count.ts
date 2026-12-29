/**
 * Turns a result such as "86 to 89%" into a function of progress, 0 to 1, that
 * always ends on exactly the text it was given.
 *
 * - "9 of 15": only the 9 counts. The total stays put.
 * - "11 s to 1 s": a drop. The 11 stays put and the 1 falls from it.
 * - Anything else counts up from zero.
 */
export function counter(text: string): (progress: number) => string {
  const parts = text.split(/(\d+(?:\.\d+)?)/); // odd entries are the numbers
  const numbers = parts.map((s, i) => {
    if (i % 2 === 0) return null;
    const to = Number(s);
    const before = parts[i - 1];
    const previous = i > 1 ? Number(parts[i - 2]) : 0;
    const next = i + 2 < parts.length ? Number(parts[i + 2]) : Infinity;
    const isTotal = /\bof\b/.test(before);
    const startsDrop = /\bto\b/.test(parts[i + 1]) && next < to;
    const endsDrop = /\bto\b/.test(before) && previous > to;
    const from = isTotal || startsDrop ? to : endsDrop ? previous : 0;
    return { from, to, decimals: s.split(".")[1]?.length ?? 0 };
  });
  return (progress) =>
    progress >= 1
      ? text
      : parts
          .map((s, i) => {
            const n = numbers[i];
            return n ? (n.from + (n.to - n.from) * progress).toFixed(n.decimals) : s;
          })
          .join("");
}
