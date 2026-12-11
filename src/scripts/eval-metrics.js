/**
 * Pure combinatorial evaluation metrics matching `veasel eval score`:
 * - Unbiased pass@k: 1 - C(n - c, k) / C(n, k)
 * - Consistency pass^k: (c / n)^k
 */

export function combinations(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i += 1) {
    result = (result * (n - r + i)) / i;
  }
  return result;
}

export function computePassAtK(n, c, k) {
  if (n <= 0 || k <= 0) return 0;
  const clampedC = Math.max(0, Math.min(n, c));
  const clampedK = Math.max(1, Math.min(n, k));
  if (n - clampedC < clampedK) return 1;
  return 1 - combinations(n - clampedC, clampedK) / combinations(n, clampedK);
}

export function computePassPowK(n, c, k) {
  if (n <= 0 || k <= 0) return 0;
  const clampedC = Math.max(0, Math.min(n, c));
  const clampedK = Math.max(1, Math.min(n, k));
  return (clampedC / n) ** clampedK;
}
