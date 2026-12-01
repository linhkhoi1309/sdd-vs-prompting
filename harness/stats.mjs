// Median and spread. We report the median with min–max and the interquartile range, never the best run.

const round2 = (x) => Math.round(x * 100) / 100;

function quantile(sorted, q) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** @param {(number|null|undefined)[]} values */
export function summarize(values) {
  const xs = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  return {
    n: xs.length,
    median: round2(quantile(xs, 0.5)),
    min: round2(xs[0]),
    max: round2(xs.at(-1)),
    q1: round2(quantile(xs, 0.25)),
    q3: round2(quantile(xs, 0.75)),
  };
}

export { round2 };
