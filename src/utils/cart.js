/** Merge duplicate product+size lines so stock is checked once per variant (max 10 each). */
export function mergeLines(items) {
  const map = new Map();
  for (const line of items) {
    const key = `${line.productId}:${line.size}`;
    const prev = map.get(key);
    if (prev) prev.qty = Math.min(10, prev.qty + line.qty);
    else map.set(key, { productId: line.productId, size: line.size, qty: line.qty });
  }
  return [...map.values()];
}

/** Flat shipping fee, free at or above the threshold (0 disables free shipping). */
export function calcShipping(subtotal, fee, freeOver) {
  if (subtotal <= 0) return 0;
  if (freeOver > 0 && subtotal >= freeOver) return 0;
  return fee;
}
