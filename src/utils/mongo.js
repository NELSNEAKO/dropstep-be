import crypto from 'crypto';

/** A new MongoDB ObjectId as a 24-character hex string (for embedded docs like images). */
export function newObjectId() {
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return time + crypto.randomBytes(8).toString('hex');
}

/** ObjectId in the extended-JSON form that $runCommandRaw / aggregateRaw expect. */
export const oid = (id) => ({ $oid: String(id) });

/**
 * Convert extended JSON returned by aggregateRaw / $runCommandRaw into plain values:
 * {$oid} -> string, {$date} -> Date, {$numberX} -> number, and `_id` -> `id`.
 */
export function fromRaw(value) {
  if (Array.isArray(value)) return value.map(fromRaw);
  if (!value || typeof value !== 'object') return value;
  if ('$oid' in value) return value.$oid;
  if ('$date' in value) {
    const d = value.$date;
    return new Date(typeof d === 'object' && d.$numberLong ? Number(d.$numberLong) : d);
  }
  for (const k of ['$numberInt', '$numberLong', '$numberDouble', '$numberDecimal']) {
    if (k in value) return Number(value[k]);
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k === '_id' ? 'id' : k] = fromRaw(v);
  return out;
}

/** Was this Prisma error a unique-index violation on the given field? */
export function isDuplicate(err, field) {
  if (err?.code !== 'P2002') return false;
  if (!field) return true;
  const target = err.meta?.target;
  return String(Array.isArray(target) ? target.join(',') : target || err.message).includes(field);
}
